import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { parse } from 'yaml';

test('Neon tests do not depend on Google authentication and must pass before deployment', () => {
  const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8'));
  assert.deepEqual(workflow.on, { push: { branches: ['main'] } });
  assert.equal(workflow.concurrency.group, 'filippo-cloud-run');
  assert.equal(workflow.concurrency.queue, 'max');
  const testJob = workflow.jobs.test;
  const deployJob = workflow.jobs.deploy;
  assert.ok(testJob, 'a separate test job is required');
  assert.ok(deployJob, 'a separate deployment job is required');
  assert.equal(deployJob.needs, 'test');
  assert.equal(testJob.permissions['id-token'], undefined);
  assert.equal(deployJob.permissions['id-token'], 'write');
  assert.equal(testJob.steps.some((step: any) => /google-github-actions\/(auth|get-secretmanager-secrets)@/.test(step.uses || '')), false);
  const testStep = testJob.steps.find((step: any) => /npm test/.test(step.run || ''));
  assert.ok(testStep);
  assert.equal(testStep.env.TEST_DATABASE_URL, '${{ secrets.NEON_TEST_DATABASE_URL }}');
  assert.equal(testStep.env.TEST_DATABASE_URL_UNPOOLED, '${{ secrets.NEON_TEST_DATABASE_URL_UNPOOLED }}');
  assert.equal(testStep.env.PRODUCTION_DATABASE_HOST, '${{ vars.NEON_PRODUCTION_DATABASE_HOST }}');
  const authIndex = deployJob.steps.findIndex((step: any) => /google-github-actions\/auth@/.test(step.uses || ''));
  const imageIndex = deployJob.steps.findIndex((step: any) => /docker build/.test(step.run || '') && /docker push/.test(step.run || ''));
  const migrationIndex = deployJob.steps.findIndex((step: any) => /scripts\/migrate-github\.sh/.test(step.run || ''));
  const deployIndex = deployJob.steps.findIndex((step: any) => /scripts\/deploy-gcp\.sh\s*$/.test(step.run || ''));
  assert.ok(authIndex >= 0 && imageIndex > authIndex);
  assert.ok(migrationIndex > imageIndex && deployIndex > migrationIndex);
  assert.equal(deployJob.steps[migrationIndex].env.DATABASE_URL_UNPOOLED, '${{ secrets.NEON_PRODUCTION_DATABASE_URL_UNPOOLED }}');
  assert.equal(deployJob.steps[authIndex].with.token_format, 'access_token');
});

test('GitHub builds and deploys the same versioned image without Cloud Build', () => {
  const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8'));
  const job = workflow.jobs.deploy;
  const build = job.steps.find((step: any) => /docker build/.test(step.run || ''));
  const script = readFileSync('scripts/deploy-gcp.sh', 'utf8');
  assert.match(build.run, /\$\{DEPLOY_SERVICE\}:\$\{DEPLOY_BUILD_ID\}/);
  assert.match(script, /\$\{DEPLOY_SERVICE\}:\$\{DEPLOY_BUILD_ID\}/);
  assert.ok(job.steps.every((step: any) => !/gcloud builds submit/.test(step.run || '')));
  assert.equal(job.env.DEPLOY_PROJECT_NUMBER, '${{ vars.GCP_PROJECT_NUMBER }}');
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
