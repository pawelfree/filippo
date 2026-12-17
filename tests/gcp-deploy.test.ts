import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const env = {
  DEPLOY_PROJECT_ID: 'test-project', DEPLOY_PROJECT_NUMBER: '123456789', DEPLOY_REGION: 'europe-west1',
  DEPLOY_SERVICE: 'filippo', DEPLOY_REPOSITORY: 'filippo', DEPLOY_SERVICE_ACCOUNT: 'runtime@test-project.iam.gserviceaccount.com',
  DEPLOY_BUILD_ID: 'build-123', DATABASE_URL_SECRET: 'database-url', OPENAI_API_KEY_SECRET: 'openai-key',
};

async function run(options: { validationOnly?: boolean; overrides?: Record<string, string> } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'filippo-deploy-test-'));
  try {
    const log = join(dir, 'calls');
    const fake = join(dir, 'gcloud');
    await writeFile(fake, '#!/usr/bin/env bash\nprintf "%s\\n" "$*" >> "$GCLOUD_CALL_LOG"\nif [[ "${FAIL_WORKER:-}" == 1 && "$1" == run && "$2" == services && "$3" == describe && "$4" == *-worker ]]; then exit 1; fi\n', { mode: 0o755 });
    const result = spawnSync('bash', ['scripts/deploy-gcp.sh', ...(options.validationOnly ? ['--validate-only'] : [])], { encoding: 'utf8', env: { ...process.env, ...env, ...options.overrides, PATH: `${dir}:${process.env.PATH}`, GCLOUD_CALL_LOG: log } });
    const calls = await readFile(log, 'utf8').catch(() => '');
    return { result, calls: calls.trim().split('\n').filter(Boolean) };
  } finally { await rm(dir, { recursive: true, force: true }); }
}

test('GCP updates only the image of existing worker and application', async () => {
  const { result, calls } = await run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(calls.length, 4);
  assert.match(calls[0], /^run services describe filippo-worker /);
  assert.match(calls[1], /^run services update filippo-worker /);
  assert.match(calls[2], /^run services update filippo /);
  assert.match(calls[3], /^run services describe filippo /);
  for (const call of [calls[1], calls[2]]) {
    assert.match(call, /--image=europe-west1-docker.pkg.dev\/test-project\/filippo\/filippo:build-123/);
    assert.doesNotMatch(call, /--(?:update-env-vars|set-env-vars|update-secrets|service-account|command|args|iap|allow-unauthenticated)/);
  }
  assert.equal(calls.some(call => /iam-policy-binding|tasks queues/.test(call)), false);
});

test('GCP deployment stops when worker or configuration is missing', async () => {
  const invalid = await run({ overrides: { DEPLOY_SERVICE: '' } });
  assert.notEqual(invalid.result.status, 0);
  assert.equal(invalid.calls.length, 0);
  const preflight = await run({ validationOnly: true });
  assert.equal(preflight.result.status, 0);
  assert.equal(preflight.calls.length, 0);
  const missingWorker = await run({ overrides: { FAIL_WORKER: '1' } });
  assert.notEqual(missingWorker.result.status, 0);
  assert.equal(missingWorker.calls.length, 1);
  assert.match(missingWorker.calls[0], /^run services describe filippo-worker /);
});

test('database preflight rejects a host not checked during tests', () => {
  const db = {
    DATABASE_URL: 'postgresql://u:p@app-pooler.example/db?sslmode=require',
    PRODUCTION_DATABASE_HOST: 'app-pooler.example',
  };
  const check = (overrides: Record<string, string>) => spawnSync(process.execPath, ['scripts/check-deploy-databases.cjs'], { encoding: 'utf8', env: { ...process.env, ...db, ...overrides } });
  assert.equal(check({}).status, 0);
  assert.notEqual(check({ PRODUCTION_DATABASE_HOST: 'other.example' }).status, 0);
  assert.notEqual(check({ PRODUCTION_DATABASE_HOST: '' }).status, 0);
});

test('GitHub migration validates the production host before running Prisma', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'filippo-migrate-test-'));
  try {
    const calls = join(dir, 'calls');
    await writeFile(join(dir, 'npm'), '#!/usr/bin/env bash\nprintf "%s" "$*" > "$CALLS"\nexit "${MIGRATION_EXIT:-0}"\n', { mode: 0o755 });
    const vars = { ...process.env, PATH: `${dir}:${process.env.PATH}`, CALLS: calls, GITHUB_OUTPUT: join(dir, 'output'), PRODUCTION_DATABASE_HOST: 'app-pooler.example', DATABASE_URL_UNPOOLED: 'postgresql://u:p@app.example/db' };
    const good = spawnSync('bash', ['scripts/migrate-github.sh'], { encoding: 'utf8', env: vars });
    assert.equal(good.status, 0, good.stderr);
    assert.equal(await readFile(calls, 'utf8'), 'run db:migrate');
    await rm(calls);
    const wrong = spawnSync('bash', ['scripts/migrate-github.sh'], { encoding: 'utf8', env: { ...vars, DATABASE_URL_UNPOOLED: 'postgresql://u:p@other.example/db' } });
    assert.notEqual(wrong.status, 0);
    assert.equal(await readFile(calls, 'utf8').catch(() => ''), '');
    const failure = spawnSync('bash', ['scripts/migrate-github.sh'], { encoding: 'utf8', env: { ...vars, MIGRATION_EXIT: '13' } });
    assert.equal(failure.status, 13);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
