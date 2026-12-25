import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase, cleanupTestDatabase, PrismaClient } from './helpers/neon-test-database';
import { enqueueTask, TaskOutboxPublisher } from '../src/background-tasks/task-outbox';
import { CloudTasksPublisher } from '../src/background-tasks/cloud-tasks-publisher';

test('outbox publication recovers from a lost acknowledgement with the same task ID', async () => {
  await createTestDatabase();
  const db = new PrismaClient();
  try {
    await assert.rejects(db.$transaction(async tx => {
      await enqueueTask(tx, 'meaning', 'job-rolled-back', 'run');
      throw new Error('rollback');
    }));
    assert.equal(await db.taskOutbox.count(), 0);
    const row = await db.$transaction(tx => enqueueTask(tx, 'meaning', 'job-1', 'run'));
    const ids: string[] = [];
    const publisher = new TaskOutboxPublisher(db, { async publish(id) { ids.push(id); if (ids.length === 1) throw new Error('response lost'); } });
    assert.equal(await publisher.publishDue(), 0);
    assert.equal((await db.taskOutbox.findUniqueOrThrow({ where: { id: row.id } })).status, 'pending');
    assert.equal(await publisher.publishDue(), 1);
    assert.deepEqual(ids, [row.id, row.id]);
    assert.equal((await db.taskOutbox.findUniqueOrThrow({ where: { id: row.id } })).status, 'published');
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('Cloud Tasks publisher sends only the outbox identifier with OIDC authentication', async () => {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const request = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input); calls.push({ url, init });
    if (url.startsWith('http://metadata.')) return new Response(JSON.stringify({ access_token: 'test-token' }), { status: 200 });
    return new Response('', { status: 409 });
  };
  const publisher = new CloudTasksPublisher({ project: 'project', region: 'europe-west1', queue: 'queue', workerUrl: 'https://worker.example', invokerServiceAccount: 'tasks@example.iam.gserviceaccount.com' }, request);
  await publisher.publish('outbox123', new Date('2026-12-17T00:00:00Z'));
  const body = JSON.parse(String(calls[1].init?.body)).task;
  assert.equal(body.name, 'projects/project/locations/europe-west1/queues/queue/tasks/outbox123');
  assert.deepEqual(JSON.parse(Buffer.from(body.httpRequest.body, 'base64').toString()), { outboxId: 'outbox123' });
  assert.equal(body.httpRequest.oidcToken.audience, 'https://worker.example');
  assert.equal(body.httpRequest.oidcToken.serviceAccountEmail, 'tasks@example.iam.gserviceaccount.com');
});

test('meaning and photo jobs atomically create cloud outbox entries', async () => {
  await createTestDatabase();
  const db = new PrismaClient();
  try {
    const { PrismaMeaningJobStore } = await import('../src/meaning-generation/prisma-meaning-job-store');
    const { PhotoJobsService } = await import('../src/lexical-senses/photo-jobs.service');
    const meanings = new PrismaMeaningJobStore(db as any);
    const meaning = await meanings.create(['casa']);
    const photo = await new PhotoJobsService(db as any, { start: async () => 'resp_1' } as any).create({ image: 'data:image/jpeg;base64,YQ==' });
    const rows = await db.taskOutbox.findMany({ orderBy: { kind: 'asc' } });
    assert.deepEqual(rows.map(({ kind, jobId, stage }) => ({ kind, jobId, stage })), [
      { kind: 'meaning', jobId: meaning.id, stage: 'run' },
      { kind: 'photo', jobId: photo.id, stage: 'poll' },
    ]);
    assert.doesNotMatch(JSON.stringify(rows), /data:image/);
  } finally {
    await db.$disconnect(); await cleanupTestDatabase();
  }
});

test('task execution fences duplicates and stale owners in the same transaction as the result', async () => {
  await createTestDatabase();
  const db = new PrismaClient();
  try {
    const { TaskExecution } = await import('../src/background-tasks/task-outbox');
    const entry = await db.taskOutbox.create({ data: { kind: 'meaning', jobId: 'job-1', stage: 'run', status: 'published' } });
    const executor = new TaskExecution(db);
    const first = await executor.claim(entry.id, 1000);
    assert.ok(first);
    assert.equal(await executor.claim(entry.id, 1000), null);
    await db.taskOutbox.update({ where: { id: entry.id }, data: { leaseUntil: new Date(0) } });
    const second = await executor.claim(entry.id, 30_000);
    assert.ok(second);
    assert.equal(await executor.complete(entry.id, first, async tx => { await tx.taskOutbox.create({ data: { kind: 'meaning', jobId: 'stale', stage: 'run' } }); }), false);
    assert.equal(await executor.complete(entry.id, second, async tx => { await tx.taskOutbox.create({ data: { kind: 'meaning', jobId: 'next', stage: 'run' } }); }), true);
    assert.equal(await db.taskOutbox.count({ where: { jobId: 'stale' } }), 0);
    assert.equal(await db.taskOutbox.count({ where: { jobId: 'next' } }), 1);
    assert.equal((await db.taskOutbox.findUniqueOrThrow({ where: { id: entry.id } })).status, 'completed');
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('worker schedules another delivery for an unfinished meaning and completes a terminal task', async () => {
  await createTestDatabase();
  const db = new PrismaClient();
  const keys = ['GOOGLE_CLOUD_PROJECT', 'TASKS_REGION', 'TASKS_QUEUE', 'TASKS_WORKER_URL', 'TASKS_INVOKER_SERVICE_ACCOUNT'] as const;
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, { GOOGLE_CLOUD_PROJECT: 'project', TASKS_REGION: 'europe-west1', TASKS_QUEUE: 'queue', TASKS_WORKER_URL: 'https://worker.example', TASKS_INVOKER_SERVICE_ACCOUNT: 'tasks@example.iam.gserviceaccount.com' });
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async (input) => String(input).startsWith('http://metadata.') ? new Response(JSON.stringify({ access_token: 'test' })) : new Response('{}');
  try {
    const { BackgroundTaskWorker } = await import('../src/background-tasks/worker.service');
    const job = await db.lexicalSenseGenerationJob.create({ data: { status: 'queued', itemsJson: '[]' } });
    const entry = await db.taskOutbox.create({ data: { kind: 'meaning', jobId: job.id, stage: 'run', status: 'published' } });
    const worker = new BackgroundTaskWorker(db as any, { runNextJob: async (id: string) => { await db.lexicalSenseGenerationJob.update({ where: { id }, data: { status: 'running', leaseUntil: new Date(Date.now() + 20_000), responseId: 'resp_test' } }); } } as any, {} as any);
    await worker.execute(entry.id);
    const rows = await db.taskOutbox.findMany({ where: { jobId: job.id }, orderBy: { generation: 'asc' } });
    assert.deepEqual(rows.map(row => row.status), ['completed', 'published']);
    assert.ok(rows[1].availableAt.getTime() > Date.now());
    await worker.execute(entry.id);
    assert.equal(await db.taskOutbox.count({ where: { jobId: job.id } }), 2);
  } finally {
    globalThis.fetch = oldFetch;
    for (const key of keys) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; }
    await db.$disconnect(); await cleanupTestDatabase();
  }
});

test('a meaning waiting longer than 30 minutes fails and can be retried', async () => {
  await createTestDatabase();
  const db = new PrismaClient();
  const keys = ['GOOGLE_CLOUD_PROJECT', 'TASKS_REGION', 'TASKS_QUEUE', 'TASKS_WORKER_URL', 'TASKS_INVOKER_SERVICE_ACCOUNT'] as const;
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  const oldFetch = globalThis.fetch;
  Object.assign(process.env, { GOOGLE_CLOUD_PROJECT: 'project', TASKS_REGION: 'europe-west1', TASKS_QUEUE: 'queue', TASKS_WORKER_URL: 'https://worker.example', TASKS_INVOKER_SERVICE_ACCOUNT: 'tasks@example.iam.gserviceaccount.com' });
  globalThis.fetch = async (input) => String(input).startsWith('http://metadata.') ? new Response(JSON.stringify({ access_token: 'test' })) : new Response('{}');
  try {
    const { PrismaMeaningJobStore } = await import('../src/meaning-generation/prisma-meaning-job-store');
    const { MeaningGenerationWorker } = await import('../src/meaning-generation/meaning-generation.worker');
    const { MeaningResponsePending } = await import('../src/meaning-generation/meaning-generator.port');
    const { BackgroundTaskWorker } = await import('../src/background-tasks/worker.service');
    const store = new PrismaMeaningJobStore(db as any);
    const job = await store.create(['casa']);
    const entry = await db.taskOutbox.findFirstOrThrow({ where: { jobId: job.id } });
    await db.taskOutbox.update({ where: { id: entry.id }, data: { createdAt: new Date(Date.now() - 31 * 60_000) } });
    await db.lexicalSenseGenerationJob.update({ where: { id: job.id }, data: { status: 'running', responseId: 'resp-pending', leaseUntil: new Date(0) } });
    const meanings = new MeaningGenerationWorker(store, { generate: async () => { throw new MeaningResponsePending(); } });
    const worker = new BackgroundTaskWorker(db as any, meanings, {} as any, {} as any, {} as any, {} as any, {} as any);
    await worker.execute(entry.id);
    const expired = await db.lexicalSenseGenerationJob.findUniqueOrThrow({ where: { id: job.id } });
    assert.equal(expired.status, 'failed');
    assert.equal(expired.errorCode, 'retry_exhausted');
    assert.equal(await db.taskOutbox.count({ where: { jobId: job.id } }), 1);
    const retry = await store.retry(job.id);
    const newJob = await db.lexicalSenseGenerationJob.findUniqueOrThrow({ where: { id: retry.id } });
    assert.equal(newJob.retryOfId, job.id);
    assert.equal(newJob.itemsJson, expired.itemsJson);
    assert.equal(newJob.status, 'queued');
  } finally {
    globalThis.fetch = oldFetch;
    for (const key of keys) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; }
    await db.$disconnect(); await cleanupTestDatabase();
  }
});

test('exercise batches save the response id and resume without starting another generation', async () => {
  await createTestDatabase();
  const db = new PrismaClient();
  try {
    const { CloudExerciseBatchService } = await import('../src/background-tasks/exercise-batch.service');
    const { BackgroundResponsePending } = await import('../src/exercise-generation/exercise-generator.port');
    const { PrismaBackgroundBatchStore } = await import('../src/exercise-generation/prisma-background-batch-store');
    const sense = await db.lexicalSense.create({ data: { language: 'it', lexicalItem: 'casa', definition: 'dom' } });
    const batch = await db.backgroundExerciseBatch.create({ data: { lexicalSenseIdsJson: JSON.stringify([sense.id]), total: 1, status: 'queued' } });
    const seen: Array<string | undefined> = [];
    const generator = { async generate(_ids: string[], resume: any) {
      seen.push(resume.responseId);
      if (!resume.responseId) { await resume.onResponseId('resp_1'); throw new BackgroundResponsePending(); }
      return { results: [{ lexical_sense_id: sense.id, slots: [] }] };
    } };
    const store = new PrismaBackgroundBatchStore(db as any, { valid: () => true } as any);
    const service = new CloudExerciseBatchService(db as any, generator as any, store);
    await service.run(batch.id);
    const waiting = await db.backgroundExerciseBatch.findUniqueOrThrow({ where: { id: batch.id } });
    assert.equal(waiting.responseId, 'resp_1'); assert.equal(waiting.status, 'waiting');
    await service.run(batch.id);
    assert.deepEqual(seen, [undefined, 'resp_1']);
    assert.equal((await db.backgroundExerciseBatch.findUniqueOrThrow({ where: { id: batch.id } })).status, 'partial');
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('private worker module initializes all handlers without starting local timers', async () => {
  await createTestDatabase();
  const keys = ['GOOGLE_CLOUD_PROJECT', 'TASKS_REGION', 'TASKS_QUEUE', 'TASKS_WORKER_URL', 'TASKS_INVOKER_SERVICE_ACCOUNT'] as const;
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, { GOOGLE_CLOUD_PROJECT: 'project', TASKS_REGION: 'europe-west1', TASKS_QUEUE: 'queue', TASKS_WORKER_URL: 'https://worker.example', TASKS_INVOKER_SERVICE_ACCOUNT: 'tasks@example.iam.gserviceaccount.com' });
  let app: any;
  try {
    const { NestFactory } = await import('@nestjs/core');
    const { WorkerModule } = await import('../src/background-tasks/worker-main');
    const { BackgroundTaskWorker } = await import('../src/background-tasks/worker.service');
    app = await NestFactory.createApplicationContext(WorkerModule, { logger: false, abortOnError: false });
    assert.ok(app.get(BackgroundTaskWorker));
  } finally {
    await app?.close();
    for (const key of keys) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; }
    await cleanupTestDatabase();
  }
});

test('exercise scan isolates invalid inputs and schedules valid batches only once', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  const keys = ['GOOGLE_CLOUD_PROJECT', 'TASKS_REGION', 'TASKS_QUEUE', 'TASKS_WORKER_URL', 'TASKS_INVOKER_SERVICE_ACCOUNT'] as const;
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, { GOOGLE_CLOUD_PROJECT: 'project', TASKS_REGION: 'europe-west1', TASKS_QUEUE: 'queue', TASKS_WORKER_URL: 'https://worker.example', TASKS_INVOKER_SERVICE_ACCOUNT: 'tasks@example.iam.gserviceaccount.com' });
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async (input) => String(input).startsWith('http://metadata.') ? new Response(JSON.stringify({ access_token: 'test' })) : new Response('{}');
  try {
    const { BackgroundTaskWorker } = await import('../src/background-tasks/worker.service');
    const good = await db.lexicalSense.create({ data: { language: 'it', lexicalItem: 'casa', definition: 'dom' } });
    const bad = await db.lexicalSense.create({ data: { language: 'it', lexicalItem: 'gatto', definition: 'kot' } });
    const slot = Math.floor(Date.now() / (30 * 60_000));
    const entry = await db.taskOutbox.create({ data: { kind: 'exercise-scan', jobId: 'global', stage: `scan-${slot}`, generation: slot, status: 'published' } });
    const worker = new BackgroundTaskWorker(db as any, {} as any, {} as any, {} as any, {} as any, { prepare: async ([id]: string[]) => { if (id === bad.id) throw new Error('bad'); return {}; } } as any, {} as any);
    await worker.execute(entry.id); await worker.execute(entry.id);
    const batches = await db.backgroundExerciseBatch.findMany({ orderBy: { status: 'asc' } });
    assert.deepEqual(batches.map(row => row.status), ['failed', 'queued']);
    assert.deepEqual(JSON.parse(batches[0].lexicalSenseIdsJson), [bad.id]);
    assert.deepEqual(JSON.parse(batches[1].lexicalSenseIdsJson), [good.id]);
    assert.equal(await db.taskOutbox.count({ where: { kind: 'exercise-batch' } }), 1);
  } finally {
    globalThis.fetch = oldFetch;
    for (const key of keys) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; }
    await db.$disconnect(); await cleanupTestDatabase();
  }
});

test('simultaneous manual scans retry older failures without duplicating a batch', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  const keys = ['GOOGLE_CLOUD_PROJECT', 'TASKS_REGION', 'TASKS_QUEUE', 'TASKS_WORKER_URL', 'TASKS_INVOKER_SERVICE_ACCOUNT'] as const;
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, { GOOGLE_CLOUD_PROJECT: 'project', TASKS_REGION: 'europe-west1', TASKS_QUEUE: 'queue', TASKS_WORKER_URL: 'https://worker.example', TASKS_INVOKER_SERVICE_ACCOUNT: 'tasks@example.iam.gserviceaccount.com' });
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async (input) => String(input).startsWith('http://metadata.') ? new Response(JSON.stringify({ access_token: 'test' })) : new Response('{}');
  try {
    const { BackgroundTaskWorker } = await import('../src/background-tasks/worker.service');
    const { ClozeService } = await import('../src/cloze/cloze.service');
    const sense = await db.lexicalSense.create({ data: { lexicalItem: 'casa', definition: 'dom' } });
    await db.backgroundExerciseBatch.create({ data: { status: 'failed', total: 1, lexicalSenseIdsJson: JSON.stringify([sense.id]), createdAt: new Date(Date.now() - 60_000) } });
    const service = new ClozeService(db as never, {} as never, {} as never, {} as never, {} as never, {} as never, {} as never, {} as never);
    await Promise.all([service.startBackgroundGeneration(), service.startBackgroundGeneration()]);
    const entries = await db.taskOutbox.findMany({ where: { kind: 'exercise-scan' } });
    assert.equal(entries.length, 2);
    const worker = new BackgroundTaskWorker(db as any, {} as any, {} as any, {} as any, {} as any, { prepare: async () => ({}) } as any, {} as any);
    await Promise.all(entries.map(entry => worker.execute(entry.id)));
    const queued = await db.backgroundExerciseBatch.findMany({ where: { status: 'queued' } });
    assert.equal(queued.length, 1); assert.deepEqual(JSON.parse(queued[0].lexicalSenseIdsJson), [sense.id]);
  } finally {
    globalThis.fetch = oldFetch;
    for (const key of keys) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; }
    await db.$disconnect(); await cleanupTestDatabase();
  }
});

test('a batch waiting for a free slot is not expired by the generation timeout', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  const keys = ['GOOGLE_CLOUD_PROJECT', 'TASKS_REGION', 'TASKS_QUEUE', 'TASKS_WORKER_URL', 'TASKS_INVOKER_SERVICE_ACCOUNT'] as const;
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, { GOOGLE_CLOUD_PROJECT: 'project', TASKS_REGION: 'europe-west1', TASKS_QUEUE: 'queue', TASKS_WORKER_URL: 'https://worker.example', TASKS_INVOKER_SERVICE_ACCOUNT: 'tasks@example.iam.gserviceaccount.com' });
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async (input) => String(input).startsWith('http://metadata.') ? new Response(JSON.stringify({ access_token: 'test' })) : new Response('{}');
  try {
    const { BackgroundTaskWorker } = await import('../src/background-tasks/worker.service');
    const { CloudExerciseBatchService } = await import('../src/background-tasks/exercise-batch.service');
    await Promise.all([0, 1].map(i => db.backgroundExerciseBatch.create({ data: { status: 'waiting', responseId: `response-${i}`, total: 0, lexicalSenseIdsJson: '[]' } })));
    const queued = await db.backgroundExerciseBatch.create({ data: { status: 'queued', total: 0, lexicalSenseIdsJson: '[]' } });
    const entry = await db.taskOutbox.create({ data: { kind: 'exercise-batch', jobId: queued.id, stage: 'run', status: 'published', createdAt: new Date(Date.now() - 45 * 60_000) } });
    let calls = 0;
    const batches = new CloudExerciseBatchService(db as never, { generate: async () => { calls++; } } as never, {} as never);
    const worker = new BackgroundTaskWorker(db as any, {} as any, {} as any, batches, {} as any, {} as any, {} as any);
    await worker.execute(entry.id);
    assert.equal(calls, 0); assert.equal((await db.backgroundExerciseBatch.findUniqueOrThrow({ where: { id: queued.id } })).status, 'queued');
    assert.equal(await db.taskOutbox.count({ where: { jobId: queued.id, status: 'published' } }), 1);
  } finally {
    globalThis.fetch = oldFetch;
    for (const key of keys) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; }
    await db.$disconnect(); await cleanupTestDatabase();
  }
});

test('Retry-After accepts seconds or a date and bounds invalid or extreme values', async () => {
  const { retryAfterMs } = await import('../src/background-tasks/retry-after');
  const now = Date.parse('2026-12-17T00:00:00Z');
  assert.equal(retryAfterMs('45', now), 45_000);
  assert.equal(retryAfterMs('Thu, 17 Dec 2026 00:01:00 GMT', now), 60_000);
  assert.equal(retryAfterMs('999999999', now), 30 * 60_000);
  assert.equal(retryAfterMs('not-a-date', now), undefined);
});

test('reconciliation recreates lost deliveries and creates missing outbox entries', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  const keys = ['GOOGLE_CLOUD_PROJECT', 'TASKS_REGION', 'TASKS_QUEUE', 'TASKS_WORKER_URL', 'TASKS_INVOKER_SERVICE_ACCOUNT', 'FILIPPO_DISABLE_BACKGROUND_GENERATION'] as const;
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, { GOOGLE_CLOUD_PROJECT: 'project', TASKS_REGION: 'europe-west1', TASKS_QUEUE: 'queue', TASKS_WORKER_URL: 'https://worker.example', TASKS_INVOKER_SERVICE_ACCOUNT: 'tasks@example.iam.gserviceaccount.com', FILIPPO_DISABLE_BACKGROUND_GENERATION: '1' });
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async (input) => String(input).startsWith('http://metadata.') ? new Response(JSON.stringify({ access_token: 'test' })) : new Response('{}');
  try {
    const { BackgroundTaskWorker } = await import('../src/background-tasks/worker.service');
    const meaning = await db.lexicalSenseGenerationJob.create({ data: { status: 'queued', itemsJson: '[]' } });
    const photo = await db.photoRecognitionJob.create({ data: { status: 'queued', fileName: 'x', responseId: 'resp' } });
    const expired = await db.lexicalSenseGenerationJob.create({ data: { status: 'queued', itemsJson: '[]', createdAt: new Date(0) } });
    await db.taskOutbox.create({ data: { kind: 'meaning', jobId: expired.id, stage: 'run', status: 'pending', createdAt: new Date(0), availableAt: new Date(0) } });
    const lost = await db.taskOutbox.create({ data: { kind: 'photo', jobId: photo.id, stage: 'poll', status: 'published', availableAt: new Date(0) } });
    const verification = await db.verificationJob.create({ data: { status: 'queued', createdAt: new Date(0) } });
    const recentStep = new Date(Date.now() - 11 * 60_000);
    await db.taskOutbox.create({ data: { kind: 'verification', jobId: verification.id, stage: 'recent-step', status: 'published', createdAt: recentStep, availableAt: recentStep } });
    let dailyPlans = 0;
    const worker = new BackgroundTaskWorker(db as any, {} as any, {} as any, {} as any, {} as any, {} as any, { recoverInterrupted: async () => {} } as any, { ensureDailyPlan: async () => { dailyPlans++; } } as any);
    await worker.reconcile(); await worker.reconcile();
    assert.equal(dailyPlans, 2);
    assert.equal((await db.taskOutbox.findUniqueOrThrow({ where: { id: lost.id } })).status, 'abandoned');
    assert.equal(await db.taskOutbox.count({ where: { kind: 'photo', jobId: photo.id, status: 'published' } }), 1);
    assert.equal(await db.taskOutbox.count({ where: { kind: 'meaning', jobId: meaning.id, status: 'published' } }), 1);
    const failed = await db.lexicalSenseGenerationJob.findUniqueOrThrow({ where: { id: expired.id } });
    assert.equal(failed.status, 'failed'); assert.equal(failed.errorCode, 'delivery_failed');
    assert.equal((await db.verificationJob.findUniqueOrThrow({ where: { id: verification.id } })).status, 'queued');
    assert.equal(await db.taskOutbox.count({ where: { kind: 'verification', jobId: verification.id, status: 'published' } }), 1);
  } finally {
    globalThis.fetch = oldFetch;
    for (const key of keys) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; }
    await db.$disconnect(); await cleanupTestDatabase();
  }
});

test('meaning jobs use the outbox even when the old mode variable is local', async () => {
  const previous = process.env.FILIPPO_TASK_MODE;
  process.env.FILIPPO_TASK_MODE = 'local';
  const entries: any[] = [];
  const db = {
    $transaction: async (fn: any) => fn({
      lexicalSenseGenerationJob: { create: async () => ({ id: 'job-1', status: 'queued' }) },
      taskOutbox: { create: async ({ data }: any) => { entries.push(data); return data; } },
    }),
  };
  try {
    const { PrismaMeaningJobStore } = await import('../src/meaning-generation/prisma-meaning-job-store');
    await new PrismaMeaningJobStore(db as any).create(['casa']);
    assert.deepEqual(entries.map(({ kind, jobId, stage }) => ({ kind, jobId, stage })), [{ kind: 'meaning', jobId: 'job-1', stage: 'run' }]);
  } finally {
    if (previous === undefined) delete process.env.FILIPPO_TASK_MODE; else process.env.FILIPPO_TASK_MODE = previous;
  }
});

test('new meaning delivered immediately is not marked interrupted before its first OpenAI response', async () => {
  await createTestDatabase();
  const db = new PrismaClient();
  const keys = ['GOOGLE_CLOUD_PROJECT', 'TASKS_REGION', 'TASKS_QUEUE', 'TASKS_WORKER_URL', 'TASKS_INVOKER_SERVICE_ACCOUNT'] as const;
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  const oldFetch = globalThis.fetch;
  Object.assign(process.env, { GOOGLE_CLOUD_PROJECT: 'project', TASKS_REGION: 'europe-west1', TASKS_QUEUE: 'queue', TASKS_WORKER_URL: 'https://worker.example', TASKS_INVOKER_SERVICE_ACCOUNT: 'tasks@example.iam.gserviceaccount.com' });
  globalThis.fetch = async (input) => String(input).startsWith('http://metadata.') ? new Response(JSON.stringify({ access_token: 'test' })) : new Response('{}');
  try {
    const { PrismaMeaningJobStore } = await import('../src/meaning-generation/prisma-meaning-job-store');
    const { MeaningGenerationWorker } = await import('../src/meaning-generation/meaning-generation.worker');
    const { MeaningResponsePending } = await import('../src/meaning-generation/meaning-generator.port');
    const { BackgroundTaskWorker } = await import('../src/background-tasks/worker.service');
    const store = new PrismaMeaningJobStore(db as any);
    const job = await store.create(['casa']);
    const entry = await db.taskOutbox.findFirstOrThrow({ where: { jobId: job.id, kind: 'meaning' } });
    const meanings = new MeaningGenerationWorker(store, { generate: async (_items, resume) => { await resume!.onResponseId!('response-test'); throw new MeaningResponsePending(); } });
    const worker = new BackgroundTaskWorker(db as any, meanings, {} as any, {} as any, {} as any, {} as any, {} as any);
    await worker.execute(entry.id);
    const result = await db.lexicalSenseGenerationJob.findUniqueOrThrow({ where: { id: job.id } });
    assert.notEqual(result.status, 'failed', result.errorMessage || '');
    assert.equal(result.responseId, 'response-test');
    assert.equal(await db.taskOutbox.count({ where: { jobId: job.id, kind: 'meaning' } }), 2);
  } finally {
    globalThis.fetch = oldFetch;
    for (const key of keys) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; }
    await db.$disconnect(); await cleanupTestDatabase();
  }
});

test('meaning delivery reports interrupted when it finds a previously running job without a response ID', async () => {
  await createTestDatabase();
  const db = new PrismaClient();
  const keys = ['GOOGLE_CLOUD_PROJECT', 'TASKS_REGION', 'TASKS_QUEUE', 'TASKS_WORKER_URL', 'TASKS_INVOKER_SERVICE_ACCOUNT'] as const;
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  const oldFetch = globalThis.fetch;
  Object.assign(process.env, { GOOGLE_CLOUD_PROJECT: 'project', TASKS_REGION: 'europe-west1', TASKS_QUEUE: 'queue', TASKS_WORKER_URL: 'https://worker.example', TASKS_INVOKER_SERVICE_ACCOUNT: 'tasks@example.iam.gserviceaccount.com' });
  globalThis.fetch = async (input) => String(input).startsWith('http://metadata.') ? new Response(JSON.stringify({ access_token: 'test' })) : new Response('{}');
  try {
    const { PrismaMeaningJobStore } = await import('../src/meaning-generation/prisma-meaning-job-store');
    const { MeaningGenerationWorker } = await import('../src/meaning-generation/meaning-generation.worker');
    const { BackgroundTaskWorker } = await import('../src/background-tasks/worker.service');
    const store = new PrismaMeaningJobStore(db as any);
    const job = await store.create(['casa']);
    const entry = await db.taskOutbox.findFirstOrThrow({ where: { jobId: job.id } });
    await db.lexicalSenseGenerationJob.update({ where: { id: job.id }, data: { status: 'running', responseId: null, leaseUntil: null } });
    let submissions = 0;
    const meanings = new MeaningGenerationWorker(store, { generate: async () => { submissions++; throw new Error('unexpected'); } });
    const worker = new BackgroundTaskWorker(db as any, meanings, {} as any, {} as any, {} as any, {} as any, {} as any);
    await worker.execute(entry.id);
    const result = await db.lexicalSenseGenerationJob.findUniqueOrThrow({ where: { id: job.id } });
    assert.equal(result.status, 'failed');
    assert.match(result.errorMessage || '', /Przerwano przed zapisaniem identyfikatora odpowiedzi OpenAI/);
    assert.equal(submissions, 0);
  } finally {
    globalThis.fetch = oldFetch;
    for (const key of keys) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; }
    await db.$disconnect(); await cleanupTestDatabase();
  }
});

test('verification is scheduled only after both exercise queues are empty and only once', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  const keys = ['GOOGLE_CLOUD_PROJECT', 'TASKS_REGION', 'TASKS_QUEUE', 'TASKS_WORKER_URL', 'TASKS_INVOKER_SERVICE_ACCOUNT'] as const;
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, { GOOGLE_CLOUD_PROJECT: 'project', TASKS_REGION: 'europe-west1', TASKS_QUEUE: 'queue', TASKS_WORKER_URL: 'https://worker.example', TASKS_INVOKER_SERVICE_ACCOUNT: 'tasks@example.iam.gserviceaccount.com' });
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async (input) => String(input).startsWith('http://metadata.') ? new Response(JSON.stringify({ access_token: 'test' })) : new Response('{}');
  try {
    const { BackgroundTaskWorker } = await import('../src/background-tasks/worker.service');
    const sense = await db.lexicalSense.create({ data: { lexicalItem: 'casa', definition: 'dom' } });
    await db.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: '{}' } });
    const one = await db.backgroundExerciseBatch.create({ data: { lexicalSenseIdsJson: '[]', status: 'queued', total: 0 } });
    const two = await db.exerciseGenerationJob.create({ data: { lexicalSenseIdsJson: '[]', status: 'queued' } });
    const first = await db.taskOutbox.create({ data: { kind: 'exercise-batch', jobId: one.id, stage: 'run', status: 'published' } });
    const second = await db.taskOutbox.create({ data: { kind: 'exercise', jobId: two.id, stage: 'run', status: 'published' } });
    const worker = new BackgroundTaskWorker(db as any, {} as any, {} as any,
      { run: async (id: string) => { await db.backgroundExerciseBatch.update({ where: { id }, data: { status: 'ready' } }); } } as any,
      { runNext: async (id: string) => { await db.exerciseGenerationJob.update({ where: { id }, data: { status: 'ready' } }); } } as any, {} as any, {} as any);
    await worker.execute(first.id);
    assert.equal(await db.verificationJob.count(), 0);
    await worker.execute(second.id);
    assert.equal(await db.verificationJob.count(), 1);
    assert.equal((await db.verificationJob.findFirstOrThrow()).origin, 'automatic');
    assert.equal(await db.taskOutbox.count({ where: { kind: 'verification' } }), 1);
    await worker.execute(second.id);
    assert.equal(await db.verificationJob.count(), 1);
  } finally {
    globalThis.fetch = oldFetch;
    for (const key of keys) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; }
    await db.$disconnect(); await cleanupTestDatabase();
  }
});

test('simultaneous final generation deliveries create one verification', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  const keys = ['GOOGLE_CLOUD_PROJECT', 'TASKS_REGION', 'TASKS_QUEUE', 'TASKS_WORKER_URL', 'TASKS_INVOKER_SERVICE_ACCOUNT'] as const;
  const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, { GOOGLE_CLOUD_PROJECT: 'project', TASKS_REGION: 'europe-west1', TASKS_QUEUE: 'queue', TASKS_WORKER_URL: 'https://worker.example', TASKS_INVOKER_SERVICE_ACCOUNT: 'tasks@example.iam.gserviceaccount.com' });
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async (input) => String(input).startsWith('http://metadata.') ? new Response(JSON.stringify({ access_token: 'test' })) : new Response('{}');
  try {
    const { BackgroundTaskWorker } = await import('../src/background-tasks/worker.service');
    const sense = await db.lexicalSense.create({ data: { lexicalItem: 'casa', definition: 'dom' } });
    await db.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: '{}' } });
    const jobs = await Promise.all([0, 1].map(() => db.exerciseGenerationJob.create({ data: { lexicalSenseIdsJson: '[]', status: 'queued' } })));
    const entries = await Promise.all(jobs.map(job => db.taskOutbox.create({ data: { kind: 'exercise', jobId: job.id, stage: 'run', status: 'published' } })));
    let completed = 0; let release!: () => void;
    const barrier = new Promise<void>(resolve => { release = resolve; });
    const exercises = { runNext: async (id: string) => {
      await db.exerciseGenerationJob.update({ where: { id }, data: { status: 'ready' } });
      if (++completed === 2) release();
      await barrier;
    } };
    const worker = new BackgroundTaskWorker(db as any, {} as any, {} as any, {} as any, exercises as any, {} as any, {} as any);
    await Promise.all(entries.map(entry => worker.execute(entry.id)));
    assert.equal(await db.verificationJob.count(), 1);
    assert.equal(await db.taskOutbox.count({ where: { kind: 'verification' } }), 1);
  } finally {
    globalThis.fetch = oldFetch;
    for (const key of keys) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; }
    await db.$disconnect(); await cleanupTestDatabase();
  }
});
