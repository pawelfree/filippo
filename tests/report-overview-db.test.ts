import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase, cleanupTestDatabase, PrismaClient } from './helpers/neon-test-database';
import { ReportOverviewController } from '../src/verification/report-overview.controller';

test('72-hour reports filter all job types, retain older active counts and load details separately', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const old = new Date(Date.now() - 73 * 3600000);
    const recent = new Date(Date.now() - 71 * 3600000);
    const sense = await db.lexicalSense.create({ data: { lexicalItem: 'casa', definition: 'dom' } });
    const meaning = await db.lexicalSenseGenerationJob.create({ data: { status: 'failed', itemsJson: '["casa"]', errorMessage: 'błąd znaczenia', createdAt: recent } });
    await db.lexicalSenseGenerationJob.create({ data: { status: 'running', itemsJson: '[]', createdAt: old } });
    await db.lexicalSenseGenerationJob.create({ data: { status: 'failed', itemsJson: '[]', createdAt: old } });
    const photo = await db.photoRecognitionJob.create({ data: { status: 'failed', fileName: 'foto.jpg', errorMessage: 'błąd zdjęcia', createdAt: recent } });
    await db.photoRecognitionJob.create({ data: { status: 'ready', fileName: 'stare.jpg', createdAt: old } });
    const batch = await db.backgroundExerciseBatch.create({ data: { status: 'failed', processed: 1, total: 1, lexicalSenseIdsJson: JSON.stringify([sense.id]), failuresJson: JSON.stringify({ [`${sense.id}:1`]: 'błąd ćwiczenia' }), createdAt: recent } });
    await db.backgroundExerciseBatch.create({ data: { status: 'ready', lexicalSenseIdsJson: '[]', total: 1, createdAt: old } });
    await db.exerciseGenerationJob.create({ data: { status: 'running', lexicalSenseIdsJson: '[]', createdAt: recent } });
    const reports = new ReportOverviewController(db as never);
    assert.deepEqual((await reports.meaningJobs()).map(job => job.id), [meaning.id]);
    assert.deepEqual((await reports.photoJobs()).map(job => job.id), [photo.id]);
    const exercises = await reports.exerciseJobs() as any[];
    assert.equal(exercises.length, 2);
    assert.equal(exercises.find(job => job.id === batch.id).status, 'partial');
    assert.equal('failuresJson' in exercises[0], false);
    const overview: any = await reports.overview();
    assert.deepEqual(overview.meanings, { active: 1, errors: 1 });
    assert.deepEqual(overview.exercises, { active: 1, errors: 1 });
    assert.deepEqual(overview.photos, { active: 0, errors: 1 });
    assert.deepEqual(await reports.detail('meaning', meaning.id), { items: ['casa'], message: 'błąd znaczenia' });
    assert.match((await reports.detail('photo', photo.id) as any).message, /foto.jpg.*błąd zdjęcia/);
    assert.deepEqual((await reports.detail('batch', batch.id) as any).items, ['casa — dom']);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});
