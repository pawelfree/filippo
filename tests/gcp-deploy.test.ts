import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const env = {
  DEPLOY_PROJECT_ID: 'test-project', DEPLOY_PROJECT_NUMBER: '123456789', DEPLOY_REGION: 'europe-west1',
  DEPLOY_SERVICE: 'filippo', DEPLOY_REPOSITORY: 'filippo', DEPLOY_SERVICE_ACCOUNT: 'runtime@test-project.iam.gserviceaccount.com',
  DEPLOY_BUILD_ID: 'build-123', DATABASE_URL_SECRET: 'database-url', DATABASE_URL_UNPOOLED_SECRET: 'database-url-direct', OPENAI_API_KEY_SECRET: 'openai-key',
};

async function run(options: { failJob?: boolean; validationOnly?: boolean; overrides?: Record<string, string> } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'filippo-deploy-test-'));
  try {
    const log = join(dir, 'calls');
    const fake = join(dir, 'gcloud');
    await writeFile(fake, '#!/usr/bin/env bash\nprintf "%s\\n" "$*" >> "$GCLOUD_CALL_LOG"\nif [[ "${FAIL_JOB:-}" == 1 && "$1 $2 $3" == "run jobs deploy" ]]; then exit 13; fi\n', { mode: 0o755 });
    const result = spawnSync('bash', ['scripts/deploy-gcp.sh', ...(options.validationOnly ? ['--validate-only'] : [])], { encoding: 'utf8', env: { ...process.env, ...env, ...options.overrides, PATH: `${dir}:${process.env.PATH}`, GCLOUD_CALL_LOG: log, FAIL_JOB: options.failJob ? '1' : '0' } });
    const calls = await readFile(log, 'utf8').catch(() => '');
    return { result, calls: calls.trim().split('\n').filter(Boolean) };
  } finally { await rm(dir, { recursive: true, force: true }); }
}

test('GCP deployment runs a single migration before deploying a protected image', async () => {
  const { result, calls } = await run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(calls.length, 4);
  assert.match(calls[0], /^run jobs deploy filippo-migrate /);
  assert.match(calls[0], /--execute-now --wait/);
  assert.match(calls[0], /--set-secrets=DATABASE_URL=database-url:latest,DATABASE_URL_UNPOOLED=database-url-direct:latest/);
  assert.match(calls[1], /^run deploy filippo /);
  assert.match(calls[1], /--no-allow-unauthenticated --invoker-iam-check --iap/);
  assert.match(calls[1], /filippo:build-123/);
  assert.match(calls[2], /^run services add-iam-policy-binding filippo /);
  assert.match(calls[3], /^run services describe filippo /);
});

test('GCP deployment stops when migration fails or configuration is invalid', async () => {
  const failed = await run({ failJob: true });
  assert.equal(failed.result.status, 13);
  assert.equal(failed.calls.length, 1);
  const invalid = await run({ overrides: { DEPLOY_SERVICE_ACCOUNT: '' } });
  assert.notEqual(invalid.result.status, 0);
  assert.equal(invalid.calls.length, 0);
  const preflight = await run({ validationOnly: true });
  assert.equal(preflight.result.status, 0);
  assert.equal(preflight.calls.length, 0);
});

test('database preflight rejects a migration target that differs from the app and rejects the production branch as test', () => {
  const db = {
    DATABASE_URL: 'postgresql://u:p@app-pooler.example/db?sslmode=require',
    DATABASE_URL_UNPOOLED: 'postgresql://u:p@app.example/db?sslmode=require',
    TEST_DATABASE_URL: 'postgresql://u:p@test-pooler.example/db?sslmode=require',
    TEST_DATABASE_URL_UNPOOLED: 'postgresql://u:p@test.example/db?sslmode=require',
  };
  const check = (overrides: Record<string, string>) => spawnSync(process.execPath, ['scripts/check-deploy-databases.cjs'], { encoding: 'utf8', env: { ...process.env, ...db, ...overrides } });
  assert.equal(check({}).status, 0);
  assert.notEqual(check({ DATABASE_URL_UNPOOLED: 'postgresql://u:p@other.example/db' }).status, 0);
  assert.notEqual(check({ TEST_DATABASE_URL: db.DATABASE_URL, TEST_DATABASE_URL_UNPOOLED: db.DATABASE_URL_UNPOOLED }).status, 0);
});
