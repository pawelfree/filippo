import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CloudExerciseBatchService } from '../src/background-tasks/exercise-batch.service';
import { BackgroundResponsePending } from '../src/exercise-generation/exercise-generator.port';

function fixture(overrides: Record<string, unknown> = {}) {
  const row: any = { id: 'batch', status: 'queued', leaseToken: null, leaseUntil: null, responseId: null, lexicalSenseIdsJson: '["sense"]', ...overrides };
  const db = { backgroundExerciseBatch: {
    findUnique: async () => ({ ...row }),
    updateMany: async ({ where, data }: any) => {
      if (where.status !== row.status || ('leaseToken' in where && where.leaseToken !== row.leaseToken)) return { count: 0 };
      if (where.leaseUntil instanceof Date && where.leaseUntil !== row.leaseUntil) return { count: 0 };
      if (where.leaseUntil?.gt && !(row.leaseUntil > where.leaseUntil.gt)) return { count: 0 };
      Object.assign(row, data); return { count: 1 };
    },
  } };
  return { row, db };
}

test('cloud batch records and resumes a pending response with a fresh lease', async () => {
  const { row, db } = fixture();
  const seen: Array<string | undefined> = [], saved: any[] = [];
  const generator = { generate: async (_ids: string[], options: any) => {
    seen.push(options.responseId);
    if (!options.responseId) { await options.onResponseId('response-1'); throw new BackgroundResponsePending(); }
    return { results: [] };
  } };
  const store = { save: async (...args: any[]) => { saved.push(args); } };
  const service = new CloudExerciseBatchService(db as never, generator as never, store as never);
  await service.run('batch');
  assert.equal(row.status, 'waiting'); assert.equal(row.responseId, 'response-1');
  await service.run('batch');
  assert.deepEqual(seen, [undefined, 'response-1']);
  assert.equal(saved.length, 1); assert.ok(saved[0][3]);
});

test('cloud batch does not restart an interrupted submission without a response ID', async () => {
  const { row, db } = fixture({ status: 'running', leaseUntil: new Date(0), leaseToken: 'expired' });
  let calls = 0;
  const service = new CloudExerciseBatchService(db as never, { generate: async () => { calls++; } } as never, {} as never);
  await service.run('batch');
  assert.equal(calls, 0); assert.equal(row.status, 'failed');
  assert.match(JSON.parse(row.failuresJson).sense, /identyfikatora/);
});

test('cloud batch ignores delivery while another worker has a valid lease', async () => {
  const { db } = fixture({ status: 'running', leaseUntil: new Date(Date.now() + 60_000), leaseToken: 'owner' });
  let calls = 0;
  await new CloudExerciseBatchService(db as never, { generate: async () => { calls++; } } as never, {} as never).run('batch');
  assert.equal(calls, 0);
});
