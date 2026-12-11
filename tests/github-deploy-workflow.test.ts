import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';

test('push to main triggers a serialized deployment with keyless Google authentication', () => {
  const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8'));
  assert.deepEqual(workflow.on, { push: { branches: ['main'] } });
  assert.equal(workflow.concurrency.group, 'filippo-cloud-run');
  assert.equal(workflow.concurrency.queue, 'max');
  assert.equal(workflow.permissions.contents, 'read');
  assert.equal(workflow.permissions['id-token'], 'write');
  const steps = workflow.jobs['build-test-deploy'].steps;
  assert.match(steps[0].uses, /^actions\/checkout@/);
  const auth = steps.find((step: any) => step.id === 'auth');
  assert.match(auth.uses, /^google-github-actions\/auth@/);
  assert.equal(auth.with.token_format, 'access_token');
  const secretStep = steps.find((step: any) => step.id === 'database-secrets');
  assert.match(secretStep.uses, /^google-github-actions\/get-secretmanager-secrets@/);
  const testIndex = steps.findIndex((step: any) => step.name === 'Run tests on the Neon test branch');
  const deployIndex = steps.findIndex((step: any) => step.name === 'Build and deploy with Cloud Build');
  assert.ok(testIndex >= 0 && deployIndex > testIndex);
  assert.match(steps[testIndex].run, /npm test/);
  assert.match(steps[testIndex].run, /check-deploy-databases\.cjs/);
  const submit = steps[deployIndex];
  assert.match(submit.run, /gcloud builds submit/);
  assert.match(submit.run, /--config=cloudbuild\.yaml/);
  assert.equal(submit.env.CLOUDSDK_AUTH_ACCESS_TOKEN, '${{ steps.auth.outputs.access_token }}');
});

test('Cloud Build rechecks database isolation before pushing or deploying an image', () => {
  const build = parse(readFileSync('cloudbuild.yaml', 'utf8'));
  assert.deepEqual(build.steps.map((step: any) => step.id), ['validate-configuration', 'check-databases', 'build-image', 'push-image', 'migrate-and-deploy']);
  for (const step of build.steps) assert.equal(step.waitFor, undefined, 'Cloud Build steps must remain sequential');
  assert.match(build.steps[1].args.join(' '), /check-deploy-databases\.cjs/);
  assert.deepEqual(build.steps[1].secretEnv, ['DATABASE_URL', 'DATABASE_URL_UNPOOLED', 'TEST_DATABASE_URL', 'TEST_DATABASE_URL_UNPOOLED']);
  assert.deepEqual(build.steps[4].args, ['scripts/deploy-gcp.sh']);
});
