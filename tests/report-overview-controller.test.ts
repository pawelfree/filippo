import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReportOverviewController } from '../src/verification/report-overview.controller';

test('summary requests aggregate counts including older active jobs and isolates failures', async () => {
  const queries: Record<string, any> = {};
  const group = (name: string, rows: any[]) => async (q: unknown) => { queries[name] = q; return rows; };
  const db: any = {
    lexicalSenseGenerationJob: { groupBy: group('meanings', [{ status: 'running', _count: { _all: 2 } }, { status: 'failed', _count: { _all: 1 } }]) },
    exerciseGenerationJob: { groupBy: group('exercises', []) },
    backgroundExerciseBatch: { groupBy: group('batches', [{ status: 'failed', _count: { _all: 3 } }]) },
    photoRecognitionJob: { groupBy: async () => { throw new Error('unavailable'); } },
    verificationJob: { groupBy: group('verification', [{ status: 'queued', _count: { _all: 1 } }]) },
  };
  const result = await new ReportOverviewController(db).overview();
  assert.deepEqual(result, { meanings: { active: 2, errors: 1 }, exercises: { active: 0, errors: 3 }, photos: null, verification: { active: 1, errors: 0 } });
  assert.deepEqual(queries.meanings.where.OR[1].status.in, ['starting', 'queued', 'running', 'waiting', 'stopping']);
  assert.ok(Math.abs(Date.now() - queries.meanings.where.OR[0].createdAt.gte.getTime() - 72 * 3600000) < 2000);
});

test('list queries select only row fields and impose a 72-hour lower bound', async () => {
  const queries: any[] = [];
  const db: any = {
    lexicalSenseGenerationJob: { findMany: async (q: unknown) => { queries.push(q); return []; } },
    photoRecognitionJob: { findMany: async (q: unknown) => { queries.push(q); return []; } },
  };
  const controller = new ReportOverviewController(db);
  await controller.meaningJobs(); await controller.photoJobs();
  for (const q of queries) {
    assert.equal(q.take, undefined);
    assert.ok(Math.abs(Date.now() - q.where.createdAt.gte.getTime() - 72 * 3600000) < 2000);
    assert.ok(!q.select.itemsJson && !q.select.resultJson && !q.select.errorMessage && !q.select.fileName);
  }
});
