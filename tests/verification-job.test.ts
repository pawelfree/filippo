import { configureTestTaskSettings } from './helpers/task-settings';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase, cleanupTestDatabase, PrismaClient } from './helpers/neon-test-database';
import { VerificationJobService } from '../src/verification/verification-job.service';

test('verification job persists progress, repairs up to three times and finishes', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  let attempts = 0, pending = true;
  try {
    const fake = {
      async qualityInventory() { return { invalid: attempts < 3 ? [{ id: 'a', hash: 'hash', attempts }] : [], findings: [], ids: pending ? ['b'] : [] }; },
      async repair() { attempts++; },
      async qualityBatch(ids: string[]) { assert.deepEqual(ids, ['b']); pending = false; },
    };
    const service = new VerificationJobService(db as any, fake as any);
    const job = await service.start();
    for (let i = 0; i < 5; i++) await service.run(job.id);
    assert.equal(attempts, 3); assert.equal(pending, false);
    assert.equal((await service.current())?.status, 'ready');
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('verification stop waits for a running step; interruption is a visible failure', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  let enter!: () => void, finish!: () => void;
  const entered = new Promise<void>(resolve => { enter = resolve; });
  const waiting = new Promise<void>(resolve => { finish = resolve; });
  try {
    const fake = { async qualityInventory() { return { invalid: [{ id: 'a', hash: 'hash', attempts: 0 }], findings: [], ids: [] }; }, async repair() { enter(); await waiting; } };
    const service = new VerificationJobService(db as any, fake as any);
    const job = await service.start();
    const running = service.run(job.id); await entered;
    await service.stop(); assert.equal((await service.current())?.status, 'stopping');
    finish(); await running; assert.equal((await service.current())?.status, 'stopped');
    const interrupted = await service.start();
    await db.verificationJob.update({ where: { id: interrupted.id }, data: { status: 'running', leaseToken: 'expired', leaseUntil: new Date(0), checkpointJson: JSON.stringify({ work: { kind: 'review', ids: ['a'] }, requests: { review: { status: 'starting', digest: 'digest' } } }) } });
    await service.recoverInterrupted();
    const failed = await db.verificationJob.findUniqueOrThrow({ where: { id: interrupted.id } });
    assert.equal(failed.status, 'failed'); assert.match(failed.error || '', /identyfikatora/);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('cloud verification schedules each next step in the durable outbox', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const service = new VerificationJobService(db as any, { qualityInventory: async () => ({ invalid: [], findings: [], ids: ['a'] }), qualityBatch: async () => [] } as any);
    const job = await service.start();
    await service.run(job.id);
    assert.equal((await service.current())?.status, 'queued');
    assert.equal(await db.taskOutbox.count({ where: { kind: 'verification', jobId: job.id } }), 2);
  } finally {
    await db.$disconnect(); await cleanupTestDatabase();
  }
});

test('no verification job is returned as JSON by the actual Nest HTTP route', async () => {
  await createTestDatabase(); let app: any;
  const restoreTaskSettings = configureTestTaskSettings();
  try {
    const { createApp } = await import('../src/create-app');
    app = await createApp({ logger: false }); await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address();
    const response = await fetch(`http://127.0.0.1:${address.port}/api/administration/verifications/exercise-quality/job`);
    assert.equal(response.status, 200); assert.deepEqual(await response.json(), { status: 'idle' });
  } finally { await app?.close(); restoreTaskSettings(); await cleanupTestDatabase(); }
});

test('expired verification resumes a known response and fails safely when submission is ambiguous', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const service = new VerificationJobService(db as any, {} as any);
    const first = await service.start();
    const checkpoint = { work: { kind: 'review', ids: ['a'] }, requests: { review: { status: 'pending', id: 'response-1', digest: 'digest' } } };
    await db.verificationJob.update({ where: { id: first.id }, data: { status: 'running', leaseToken: 'stale', leaseUntil: new Date(0), checkpointJson: JSON.stringify(checkpoint) } });
    await service.recoverInterrupted();
    const resumed = await db.verificationJob.findUniqueOrThrow({ where: { id: first.id } });
    assert.equal(resumed.status, 'queued'); assert.equal(JSON.parse(resumed.checkpointJson!).requests.review.id, 'response-1');
    await db.verificationJob.update({ where: { id: first.id }, data: { status: 'failed' } });
    const second = await service.start();
    checkpoint.requests.review = { status: 'starting', id: '', digest: 'digest' };
    await db.verificationJob.update({ where: { id: second.id }, data: { status: 'running', leaseToken: 'stale', leaseUntil: new Date(0), checkpointJson: JSON.stringify(checkpoint) } });
    await service.recoverInterrupted();
    assert.equal((await db.verificationJob.findUniqueOrThrow({ where: { id: second.id } })).status, 'failed');
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('specific verification requests are queued and do not replace an active job', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const service = new VerificationJobService(db as any, {} as any);
    const job = await service.start({ kind: 'repair', id: 'exercise', hash: 'version' });
    const stored = await db.verificationJob.findUniqueOrThrow({ where: { id: job.id } });
    assert.deepEqual(JSON.parse(stored.checkpointJson!).work, { kind: 'repair', id: 'exercise', hash: 'version' });
    await assert.rejects(service.start({ kind: 'review', ids: ['different'] }), /już uruchomiona/);
    assert.equal(await db.verificationJob.count(), 1);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});
