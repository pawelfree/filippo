import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { PrismaMeaningJobStore } from '../src/meaning-generation/prisma-meaning-job-store';

test('retry lineage blocks duplicates while independent identical batches remain retryable', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'filippo-retry-'));
  const previous = process.env.DATABASE_URL;
  const database = join(directory, 'test.db');
  process.env.DATABASE_URL = `file:${database}`;
  let db: PrismaClient | undefined;
  try {
    const root = join(process.cwd(), 'prisma', 'migrations');
    const migrations = (await readdir(root, { withFileTypes: true })).filter((x) => x.isDirectory()).map((x) => x.name).sort();
    for (const migration of migrations) {
      const result = spawnSync('sqlite3', ['-bail', database], { input: await readFile(join(root, migration, 'migration.sql'), 'utf8'), encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr);
    }
    db = new PrismaClient();
    const store = new PrismaMeaningJobStore(db as never);
    const first = await db.lexicalSenseGenerationJob.create({ data: { status: 'failed', itemsJson: '["casa"]' } });
    const independent = await db.lexicalSenseGenerationJob.create({ data: { status: 'failed', itemsJson: '["casa"]' } });
    const results = await Promise.allSettled([store.retry(first.id), store.retry(first.id)]);
    assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);
    assert.equal(results.filter((item) => item.status === 'rejected').length, 1);
    const next = await db.lexicalSenseGenerationJob.findUniqueOrThrow({ where: { retryOfId: first.id } });
    assert.equal(next.status, 'queued');
    assert.equal((await store.list()).find((job) => job.id === next.id)?.retryOfId, first.id);
    await assert.rejects(() => store.retry(first.id), /już ponowione/);
    await db.lexicalSenseGenerationJob.update({ where: { id: next.id }, data: { status: 'failed' } });
    const third = await store.retry(next.id);
    assert.equal((await db.lexicalSenseGenerationJob.findUniqueOrThrow({ where: { id: third.id } })).retryOfId, next.id);
    const independentRetry = await store.retry(independent.id);
    assert.equal((await db.lexicalSenseGenerationJob.findUniqueOrThrow({ where: { id: independentRetry.id } })).retryOfId, independent.id);
  } finally {
    await db?.$disconnect();
    if (previous === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = previous;
    await rm(directory, { recursive: true, force: true });
  }
});
