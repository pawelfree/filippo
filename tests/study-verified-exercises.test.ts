import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTestDatabase, cleanupTestDatabase, PrismaClient } from './helpers/neon-test-database';
import { PrismaStudyAvailability } from '../src/study/prisma-study-availability';
import { PrismaExerciseCatalog } from '../src/exercise-catalog/prisma-exercise-catalog';
import { exerciseFingerprint, hasUnverifiedExercises } from '../src/exercise-catalog/verification-eligibility';
import { PrismaExerciseJobStore } from '../src/cloze/prisma-exercise-job-store';

test('study availability follows the current accepted verification, including content and meaning edits', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const sense = await db.lexicalSense.create({ data: { lexicalItem: 'città "nuova"', definition: 'miasto\nnowe' } });
    const exercise = await db.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify({ text: 'l’acqua\nè buona' }) }, include: { lexicalSense: true } });
    const study = new PrismaStudyAvailability(db as never, { valid: () => true });
    const catalog = new PrismaExerciseCatalog(db as never);
    assert.equal((await study.readySenses()).has(sense.id), false);
    assert.equal(await hasUnverifiedExercises(db as never), true);
    assert.equal((await study.nextClozeCandidate(new Date(), 'new')).candidate, null);
    await db.exerciseVerification.create({ data: { exerciseId: exercise.id, contentHash: exerciseFingerprint(exercise), status: 'problem' } });
    assert.equal((await study.readySenses()).has(sense.id), false);
    await db.exerciseVerification.update({ where: { exerciseId: exercise.id }, data: { status: 'ok' } });
    assert.equal((await study.readySenses()).has(sense.id), true);
    assert.equal(await hasUnverifiedExercises(db as never), false);
    assert.equal((await catalog.findVerifiedBySenses([sense.id])).length, 1);
    assert.equal((await study.nextClozeCandidate(new Date(), 'new')).candidate?.lexicalSenseId, sense.id);
    await db.clozeExercise.update({ where: { id: exercise.id }, data: { contentJson: '{"text":"changed"}' } });
    assert.equal((await study.readySenses()).has(sense.id), false);
    assert.equal(await hasUnverifiedExercises(db as never), true);
    assert.equal((await catalog.findVerifiedBySenses([sense.id])).length, 0);
    const changed = await db.clozeExercise.findUniqueOrThrow({ where: { id: exercise.id }, include: { lexicalSense: true } });
    await db.exerciseVerification.update({ where: { exerciseId: exercise.id }, data: { status: 'manual', contentHash: exerciseFingerprint(changed) } });
    assert.equal((await study.readySenses()).has(sense.id), true);
    await db.lexicalSense.update({ where: { id: sense.id }, data: { definition: 'inne znaczenie' } });
    assert.equal((await study.readySenses()).has(sense.id), false);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('generation completes without assigning an unverified exercise', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    const sense = await db.lexicalSense.create({ data: { lexicalItem: 'casa', definition: 'dom' } });
    const assignment = await db.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'preparing' } });
    const job = await db.exerciseGenerationJob.create({ data: { assignmentId: assignment.id, lexicalSenseIdsJson: JSON.stringify([sense.id]), status: 'running' } });
    const exercise = await db.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: '{}' } });
    await new PrismaExerciseJobStore(db as never).complete(job.id, async () => ({ exerciseId: exercise.id, failures: {} }));
    const saved = await db.clozeAssignment.findUniqueOrThrow({ where: { id: assignment.id } });
    assert.equal(saved.status, 'preparing');
    assert.equal(saved.exerciseId, null);
    assert.equal((await db.exerciseGenerationJob.findUniqueOrThrow({ where: { id: job.id } })).status, 'ready');
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});

test('new exercise selection stops at the daily plan and resumes with a new plan tomorrow', async () => {
  await createTestDatabase(); const db = new PrismaClient();
  try {
    await db.dailyStudySettings.update({ where: { id: 'local' }, data: { dailyLimit: 1 } });
    const first = await db.lexicalSense.create({ data: { lexicalItem: 'uno', definition: 'jeden', createdAt: new Date('2026-01-01T00:00:00Z') } });
    const second = await db.lexicalSense.create({ data: { lexicalItem: 'due', definition: 'dwa', createdAt: new Date('2026-01-02T00:00:00Z') } });
    for (const sense of [first, second]) {
      const exercise = await db.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: '{}' }, include: { lexicalSense: true } });
      await db.exerciseVerification.create({ data: { exerciseId: exercise.id, contentHash: exerciseFingerprint(exercise), status: 'ok' } });
    }
    const availability = new PrismaStudyAvailability(db as never, { valid: () => true });
    const today = new Date('2026-12-10T12:00:00Z');
    assert.equal((await availability.nextClozeCandidate(today, 'new')).candidate?.lexicalSenseId, first.id);
    await db.studyAttempt.create({ data: { eventId: 'daily-one', lexicalSenseId: first.id, presentationToken: 'test', kind: 'new', rating: 3, reviewedAt: today, dayKey: '2026-12-10' } });
    await db.fsrsState.create({ data: { learnerId: 'local', lexicalSenseId: first.id, dueAt: today } });
    assert.equal((await availability.nextClozeCandidate(today, 'new')).candidate, null);
    assert.equal((await availability.nextClozeCandidate(new Date('2026-12-11T12:00:00Z'), 'new')).candidate?.lexicalSenseId, second.id);
    (availability as any).daily.summary = async () => { throw new Error('Dzienna paczka niedostępna'); };
    assert.equal((await availability.nextClozeCandidate(today, 'review')).candidate?.lexicalSenseId, first.id);
  } finally { await db.$disconnect(); await cleanupTestDatabase(); }
});
