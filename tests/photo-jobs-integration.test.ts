import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase, cleanupTestDatabase, PrismaClient } from './helpers/neon-test-database';
import { PhotoJobsService } from '../src/lexical-senses/photo-jobs.service';

test('photo jobs store only response ID, resume independently and enqueue missing words once', async () => {
  await createTestDatabase();
  const db = new PrismaClient();
  let pending = true, fails = false;
  const recognizer = {
    start: async () => 'resp_123',
    poll: async (id: string) => {
      assert.equal(id, 'resp_123');
      if (fails) throw new Error('Błąd rozpoznawania');
      if (pending) return null;
      return [
        { text: 'casa', language: 'it', uncertain: false, reason: '' },
        { text: 'cane', language: 'it', uncertain: false, reason: '' },
        { text: 'gatto', language: 'it', uncertain: false, reason: '' },
        { text: '', language: 'unknown', uncertain: true, reason: 'nieczytelne' },
      ];
    },
  };
  const worker = new PhotoJobsService(db as any, recognizer as any);
  try {
    await db.lexicalSense.create({ data: { language: 'it', lexicalItem: 'casa', definition: 'casa' } });
    const job = await worker.create({ image: 'data:image/jpeg;base64,YQ==', fileName: 'pagina.jpg' });
    const initiallyStored = await db.photoRecognitionJob.findUniqueOrThrow({ where: { id: job.id } });
    assert.equal(initiallyStored.responseId, 'resp_123');
    assert.equal('image' in initiallyStored, false);
    assert.doesNotMatch(JSON.stringify(initiallyStored), /data:image/);
    await worker.runNext();
    assert.equal((await db.photoRecognitionJob.findUniqueOrThrow({ where: { id: job.id } })).status, 'queued');
    pending = false;
    await db.photoRecognitionJob.update({ where: { id: job.id }, data: { status: 'running', leaseToken: 'stale', leaseUntil: new Date(0) } });
    await worker.runNext();
    const stored = await db.photoRecognitionJob.findUniqueOrThrow({ where: { id: job.id } });
    assert.equal(stored.status, 'ready');
    assert.deepEqual(JSON.parse(stored.resultJson!), { recognized: ['casa', 'cane', 'gatto'], added: 2, existing: 1, unrecognized: 1 });
    const queued = await db.lexicalSenseGenerationJob.findMany();
    assert.deepEqual(JSON.parse(queued[0].itemsJson), ['cane', 'gatto']);
    const duplicate = await worker.create({ image: 'data:image/jpeg;base64,YQ==', fileName: 'ponownie.jpg' });
    await worker.runNext();
    assert.equal(await db.lexicalSenseGenerationJob.count(), 1);
    assert.equal(JSON.parse((await db.photoRecognitionJob.findUniqueOrThrow({ where: { id: duplicate.id } })).resultJson!).added, 0);
    fails = true;
    await worker.create({ image: 'data:image/jpeg;base64,YQ==', fileName: 'blad.jpg' });
    await worker.runNext();
    const failed = (await worker.list()).find((entry) => entry.fileName === 'blad.jpg');
    assert.equal(failed?.status, 'failed'); assert.equal(failed?.errorMessage, 'Nie udało się przetworzyć zdjęcia.');
    assert.equal('responseId' in failed!, false);
    const interrupted = await db.photoRecognitionJob.create({ data: { fileName: 'przerwane.jpg', status: 'starting', createdAt: new Date(0) } });
    await worker.runNext();
    const recovered = await db.photoRecognitionJob.findUniqueOrThrow({ where: { id: interrupted.id } });
    assert.equal(recovered.status, 'failed');
    assert.equal(recovered.responseId, null);
    assert.equal(recovered.errorMessage, 'Nie udało się przetworzyć zdjęcia.');
    const rejected = new PhotoJobsService(db as any, { start: async () => { throw new Error('connection lost'); } } as any);
    const failedStart = await rejected.create({ image: 'data:image/jpeg;base64,YQ==' });
    assert.equal(failedStart.status, 'failed');
    assert.equal((await db.photoRecognitionJob.findUniqueOrThrow({ where: { id: failedStart.id } })).errorMessage, 'Nie udało się przetworzyć zdjęcia.');
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});
