import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
  const submitIndex = deployJob.steps.findIndex((step: any) => /gcloud builds submit/.test(step.run || ''));
  assert.ok(authIndex >= 0 && submitIndex > authIndex);
  assert.equal(deployJob.steps[authIndex].with.token_format, 'access_token');
});

test('Cloud Build rechecks database isolation before pushing or deploying an image', () => {
  const build = parse(readFileSync('cloudbuild.yaml', 'utf8'));
  assert.deepEqual(build.steps.map((step: any) => step.id), ['validate-configuration', 'check-databases', 'build-image', 'push-image', 'migrate-and-deploy']);
  for (const step of build.steps) assert.equal(step.waitFor, undefined, 'Cloud Build steps must remain sequential');
  assert.match(build.steps[1].args.join(' '), /check-deploy-databases\.cjs/);
  assert.deepEqual(build.steps[1].secretEnv, ['DATABASE_URL', 'DATABASE_URL_UNPOOLED', 'TEST_DATABASE_URL', 'TEST_DATABASE_URL_UNPOOLED']);
  assert.deepEqual(build.steps[4].args, ['scripts/deploy-gcp.sh']);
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
