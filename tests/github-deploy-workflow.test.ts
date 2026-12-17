import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { parse } from 'yaml';

test('workflow isolates test, build, migration and deployment in the required order', () => {
  const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8'));
  assert.deepEqual(workflow.on, { push: { branches: ['main'] } });
  assert.equal(workflow.concurrency.group, 'filippo-cloud-run');
  assert.equal(workflow.concurrency.queue, 'max');
  const { test: testJob, build, migrate, deploy } = workflow.jobs;
  assert.deepEqual(Object.keys(workflow.jobs), ['test', 'build', 'migrate', 'deploy']);
  assert.equal(build.needs, 'test');
  assert.equal(migrate.needs, 'build');
  assert.deepEqual(deploy.needs, ['build', 'migrate']);
  assert.equal(testJob.permissions['id-token'], undefined);
  assert.equal(migrate.permissions['id-token'], undefined);
  assert.equal(build.permissions['id-token'], 'write');
  assert.equal(deploy.permissions['id-token'], 'write');
  for (const job of [testJob, migrate]) assert.equal(job.steps.some((step: any) => /google-github-actions\/(auth|get-secretmanager-secrets)@/.test(step.uses || '')), false);
  const testStep = testJob.steps.find((step: any) => /npm test/.test(step.run || ''));
  assert.ok(testStep);
  assert.equal(testStep.env.TEST_DATABASE_URL, '${{ secrets.NEON_TEST_DATABASE_URL }}');
  assert.equal(testStep.env.TEST_DATABASE_URL_UNPOOLED, '${{ secrets.NEON_TEST_DATABASE_URL_UNPOOLED }}');
  assert.equal(testStep.env.PRODUCTION_DATABASE_HOST, '${{ vars.NEON_PRODUCTION_DATABASE_HOST }}');
  const migration = migrate.steps.find((step: any) => /scripts\/migrate-github\.sh/.test(step.run || ''));
  assert.ok(migration);
  assert.equal(migration.env.DATABASE_URL_UNPOOLED, '${{ secrets.NEON_PRODUCTION_DATABASE_URL_UNPOOLED }}');
  assert.equal(migration.env.PRODUCTION_DATABASE_HOST, '${{ vars.NEON_PRODUCTION_DATABASE_HOST }}');
  for (const job of [build, deploy]) {
    const auth = job.steps.find((step: any) => /google-github-actions\/auth@/.test(step.uses || ''));
    assert.equal(auth.with.token_format, 'access_token');
  }
  assert.ok(build.steps.some((step: any) => /deploy-gcp\.sh --validate-only/.test(step.run || '')));
  assert.ok(deploy.steps.some((step: any) => /scripts\/deploy-gcp\.sh\s*$/.test(step.run || '')));
});

test('workflow does not supply worker configuration from GitHub variables', () => {
  const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8'));
  for (const job of [workflow.jobs.build, workflow.jobs.deploy]) {
    for (const key of ['DEPLOY_TASK_MODE', 'DEPLOY_WORKER_SERVICE', 'DEPLOY_TASKS_QUEUE', 'DEPLOY_TASKS_INVOKER', 'DEPLOY_SCHEDULER_INVOKER', 'DEPLOY_OPENAI_MODEL', 'DEPLOY_OPENAI_EXERCISE_MODEL', 'DEPLOY_DISABLE_BACKGROUND_GENERATION']) assert.equal(job.env[key], undefined, key);
  }
});

test('deploy uses the image built in the original build attempt, including on a later retry', () => {
  const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8'));
  const { build, deploy } = workflow.jobs;
  const step = build.steps.find((item: any) => item.id === 'image');
  const script = readFileSync('scripts/deploy-gcp.sh', 'utf8');
  assert.equal(build.env.DEPLOY_BUILD_ID, '${{ github.sha }}-${{ github.run_id }}-${{ github.run_attempt }}');
  assert.equal(build.outputs.build_id, '${{ steps.image.outputs.build_id }}');
  assert.equal(deploy.env.DEPLOY_BUILD_ID, '${{ needs.build.outputs.build_id }}');
  assert.match(step.run, /docker build[\s\S]*docker push[\s\S]*build_id=%s/);
  assert.match(step.run, /\$\{DEPLOY_SERVICE\}:\$\{DEPLOY_BUILD_ID\}/);
  assert.match(step.run, /"\$DEPLOY_BUILD_ID" >> "\$GITHUB_OUTPUT"/);
  assert.match(script, /\$\{DEPLOY_SERVICE\}:\$\{DEPLOY_BUILD_ID\}/);
  for (const key of ['DEPLOY_PROJECT_ID', 'DEPLOY_PROJECT_NUMBER', 'DEPLOY_REGION', 'DEPLOY_SERVICE', 'DEPLOY_REPOSITORY', 'DEPLOY_SERVICE_ACCOUNT']) assert.equal(build.env[key], deploy.env[key], key);
  assert.ok(Object.values(workflow.jobs).every((job: any) => job.steps.every((item: any) => !/gcloud builds submit/.test(item.run || ''))));
});

test('build output selects the same pushed image when deployment is retried', () => {
  const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8'));
  const buildStep = workflow.jobs.build.steps.find((step: any) => step.id === 'image');
  const dir = mkdtempSync(join(tmpdir(), 'filippo-image-retry-'));
  try {
    const output = join(dir, 'output');
    const dockerLog = join(dir, 'docker-calls');
    const gcloudLog = join(dir, 'gcloud-calls');
    writeFileSync(join(dir, 'docker'), '#!/bin/sh\nif [ "$1" = login ]; then cat >/dev/null; fi\nprintf "%s\\n" "$*" >> "$DOCKER_CALLS"\n', { mode: 0o755 });
    writeFileSync(join(dir, 'gcloud'), '#!/bin/sh\nprintf "%s\\n" "$*" >> "$GCLOUD_CALLS"\n', { mode: 0o755 });
    const vars = { ...process.env, PATH: `${dir}:${process.env.PATH}`, GITHUB_OUTPUT: output, DOCKER_CALLS: dockerLog, GCLOUD_CALLS: gcloudLog,
      ACCESS_TOKEN: 'test-token', DEPLOY_PROJECT_ID: 'test-project', DEPLOY_PROJECT_NUMBER: '123456789', DEPLOY_REGION: 'europe-west1',
      DEPLOY_SERVICE: 'filippo', DEPLOY_REPOSITORY: 'filippo', DEPLOY_SERVICE_ACCOUNT: 'runtime@test-project.iam.gserviceaccount.com',
      DEPLOY_BUILD_ID: 'commit-123-1', DATABASE_URL_SECRET: 'database-url', OPENAI_API_KEY_SECRET: 'openai-key' };
    const built = spawnSync('bash', ['-c', buildStep.run], { encoding: 'utf8', env: vars });
    assert.equal(built.status, 0, built.stderr);
    const buildId = readFileSync(output, 'utf8').trim().match(/^build_id=(.+)$/)?.[1];
    assert.equal(buildId, 'commit-123-1');
    const deployed = spawnSync('bash', ['scripts/deploy-gcp.sh'], { encoding: 'utf8', env: { ...vars, GITHUB_RUN_ATTEMPT: '2', DEPLOY_BUILD_ID: buildId! } });
    assert.equal(deployed.status, 0, deployed.stderr);
    const image = `europe-west1-docker.pkg.dev/test-project/filippo/filippo:${buildId}`;
    assert.ok(readFileSync(dockerLog, 'utf8').includes(`push ${image}`));
    assert.ok(readFileSync(gcloudLog, 'utf8').includes(`--image=${image}`));
    assert.doesNotMatch(readFileSync(gcloudLog, 'utf8'), /commit-123-2/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('test runner rejects production endpoint before running a database test', () => {
  const result = spawnSync(process.execPath, ['scripts/run-tests.cjs', 'tests/neon-schema.test.ts'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      DATABASE_URL: 'postgresql://test-guard@production-pooler.example/db',
      TEST_DATABASE_URL: 'postgresql://u:p@production-pooler.example/db',
      TEST_DATABASE_URL_UNPOOLED: 'postgresql://u:p@production.example/db',
    },
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /osobnej gałęzi Neon/);
});

test('GitHub checkout and setup-node actions use pinned Node 24 versions', () => {
  const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8'));
  const checkout = 'actions/checkout@d23441a48e516b6c34aea4fa41551a30e30af803';
  const setupNode = 'actions/setup-node@249970729cb0ef3589644e2896645e5dc5ba9c38';
  assert.equal(workflow.jobs.test.steps.find((step: any) => step.name === 'Check out the pushed commit').uses, checkout);
  assert.equal(workflow.jobs.test.steps.find((step: any) => step.name === 'Install Node.js').uses, setupNode);
  assert.equal(workflow.jobs.deploy.steps.find((step: any) => step.name === 'Check out the tested commit').uses, checkout);
});


test('test runner supplies isolated model configuration without depending on local environment', () => {
  const dir = mkdtempSync(join(tmpdir(), 'filippo-ci-model-'));
  try {
    const fixture = join(dir, 'model-environment.test.cjs');
    writeFileSync(fixture, `const { test } = require('node:test');
const assert = require('node:assert/strict');
test('test runner supplies isolated model - child', () => { assert.equal(process.env.OPENAI_MODEL, 'test-model'); assert.equal(process.env.OPENAI_EXERCISE_MODEL, 'test-model'); });
`);
    const parentEnv = { ...process.env };
    delete parentEnv.NODE_TEST_CONTEXT;
    delete parentEnv.OPENAI_MODEL;
    delete parentEnv.OPENAI_EXERCISE_MODEL;
    for (const models of [{}, { OPENAI_MODEL: 'production-model', OPENAI_EXERCISE_MODEL: 'production-exercise-model' }]) {
      const result = spawnSync(process.execPath, ['scripts/run-tests.cjs', fixture], {
        encoding: 'utf8', env: { ...parentEnv,
          DATABASE_URL: 'postgresql://test-guard@production.example/db',
          TEST_DATABASE_URL: 'postgresql://u:p@test-pooler.example/db',
          TEST_DATABASE_URL_UNPOOLED: 'postgresql://u:p@test.example/db',
          ...models,
        },
      });
      assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
      assert.match(result.stdout, /test runner supplies isolated model - child/);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
