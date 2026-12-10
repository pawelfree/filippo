import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { Rating } from 'ts-fsrs';
import { ClozeService } from '../src/cloze/cloze.service';
import { PrismaExerciseJobStore } from '../src/cloze/prisma-exercise-job-store';
import { ExerciseGenerationWorker } from '../src/exercise-generation/exercise-generation.worker';
import { PrismaMeaningCatalog } from '../src/meaning-catalog/prisma-meaning-catalog';
import { PrismaExerciseCatalog } from '../src/exercise-catalog/prisma-exercise-catalog';
import { ExerciseContentValidator } from '../src/exercise-catalog/exercise-content';
import { DefaultAnswerEvaluator } from '../src/answer-evaluation/default-answer-evaluator';
import { FsrsReviewScheduler } from '../src/review-scheduler/fsrs-review-scheduler';
import { GrammarObservationsAdapter } from '../src/profile/grammar-observations.adapter';
import { makeFsrsService } from './helpers/fsrs-service';
import { makeStudyService } from './helpers/study-service';

const migrationRoot = join(process.cwd(), 'prisma', 'migrations');
async function database(fn: (prisma: PrismaClient) => Promise<void>) {
  const directory = await mkdtemp(join(tmpdir(), 'filippo-assignment-'));
  const oldUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = `file:${join(directory, 'test.db')}`;
  let prisma: PrismaClient | undefined;
  try {
    for (const migration of (await readdir(migrationRoot, { withFileTypes: true })).filter((x) => x.isDirectory()).map((x) => x.name).sort()) {
      const result = spawnSync('sqlite3', [join(directory, 'test.db')], { input: await readFile(join(migrationRoot, migration, 'migration.sql'), 'utf8'), encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr);
    }
    prisma = new PrismaClient(); await fn(prisma);
  } finally { await prisma?.$disconnect(); if (oldUrl === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = oldUrl; await rm(directory, { recursive: true, force: true }); }
}
function exercise(id: string, position: number) {
  return { exercise_id: `${id}-${position}`, task_type: 'fill_blank', lexical_sense_id: id, prompt: [{ text: 'La ' }, { gap_id: 'word' }, { text: ' è breve.' }], sentence_pl: 'Przerwa jest krótka.', hints: [], intent: 'practice', difficulty: 'easy', gaps: ['word'], answer_keys: { main: { fragments: { word: 'tregua' } } }, success_checks_by_answer_key: { main: [{ taxonomy_node_id: 'CAT-01-CON-02-VAR-002', evidence_class: 'direct' }] }, primary_grammar_target: { taxonomy_node_id: 'CAT-01-CON-02-VAR-002' } };
}
function services(prisma: PrismaClient, generator: any) {
  const fsrs = makeFsrsService(prisma as never), study = makeStudyService(prisma as never, fsrs);
  const catalog = new PrismaExerciseCatalog(prisma as never);
  const service = new ClozeService(prisma as never, new FsrsReviewScheduler(prisma as never, fsrs), study, new GrammarObservationsAdapter(), catalog, new PrismaMeaningCatalog(prisma as never), new ExerciseContentValidator(), new DefaultAnswerEvaluator());
  const store = new PrismaExerciseJobStore(prisma as never);
  return { service, worker: new ExerciseGenerationWorker(store, catalog, generator, new ExerciseContentValidator()), store, study };
}

test('assignment returns the Polish definition belonging to its exact meaning', async () => database(async (prisma) => {
  const first = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'cessate il fuoco', detailsJson: JSON.stringify({ definition_pl: 'zawieszenie broni' }) } });
  const second = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'pausa', detailsJson: JSON.stringify({ definition_pl: 'chwila wytchnienia' }) } });
  const row = await prisma.clozeExercise.create({ data: { lexicalSenseId: second.id, position: 1, contentJson: JSON.stringify(exercise(second.id, 1)) } });
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: second.id, exerciseId: row.id, kind: 'new', status: 'ready' } });
  const { service } = services(prisma, {});
  assert.equal((await service.get(assignment.id)).current?.meaningPl, 'chwila wytchnienia');
  await prisma.lexicalSense.update({ where: { id: second.id }, data: { detailsJson: '{}' } });
  assert.equal((await service.get(assignment.id)).current?.meaningPl, null);
  assert.notEqual(first.id, second.id);
}));

test('one assignment records each FSRS review and only the first grammar observation that day', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'przerwa', detailsJson: '{}' } });
  for (const position of [1, 2]) await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position, contentJson: JSON.stringify(exercise(sense.id, position)) } });
  const { service, study } = services(prisma, {});
  const first = await service.create('new');
  assert.equal(first.status, 'ready');
  assert.equal((await service.active())?.id, first.id);
  const payload = { eventId: randomUUID(), responses: { word: 'wrong' }, rating: Rating.Again, mistakeCount: 1 };
  const answered = await service.answer(first.id, payload);
  assert.equal(answered.finished, true);
  assert.deepEqual((await service.answer(first.id, payload)).accepted, answered.accepted);
  await assert.rejects(() => service.answer(first.id, { ...payload, rating: Rating.Good }));
  assert.equal(await prisma.fsrsReview.count(), 1);
  assert.equal(await prisma.grammarObservation.count(), 1);

  const state = await prisma.fsrsState.findFirstOrThrow({ where: { lexicalSenseId: sense.id } });
  const card = JSON.parse(state.schedulerData!); card.dueAt = new Date(Date.now() - 1000).toISOString();
  await prisma.fsrsState.update({ where: { id: state.id }, data: { dueAt: new Date(card.dueAt), schedulerData: JSON.stringify(card) } });
  const second = await service.create('review');
  assert.equal(second.current?.exerciseId, first.current?.exerciseId);
  await new Promise((resolve) => setTimeout(resolve, 5));
  const secondPayload = { eventId: randomUUID(), responses: { word: 'tregua' }, rating: Rating.Good, mistakeCount: 0 };
  await service.answer(second.id, secondPayload);
  assert.equal(await prisma.fsrsReview.count(), 2);
  assert.equal(await prisma.grammarObservation.count(), 1);
  await assert.rejects(() => service.answer(second.id, { ...secondPayload, mistakeCount: 3 }));
  const latest = await prisma.clozeAttempt.findUniqueOrThrow({ where: { eventId: secondPayload.eventId } });
  await prisma.clozeAttempt.update({ where: { eventId: latest.eventId }, data: { reviewedAt: new Date(Date.now() - 26 * 60 * 60 * 1000) } });
  await prisma.clozeAttempt.update({ where: { eventId: payload.eventId }, data: { reviewedAt: new Date(Date.now() - 26 * 60 * 60 * 1000) } });
  const updated = await prisma.fsrsState.findFirstOrThrow({ where: { lexicalSenseId: sense.id } });
  const updatedCard = JSON.parse(updated.schedulerData!); updatedCard.dueAt = new Date(Date.now() - 1000).toISOString();
  await prisma.fsrsState.update({ where: { id: updated.id }, data: { dueAt: new Date(updatedCard.dueAt), schedulerData: JSON.stringify(updatedCard) } });
  const later = await service.create('review');
  assert.notEqual(later.current?.exerciseId, first.current?.exerciseId);
}));

test('generation jobs are separate, retry after failure, and reset cancels writes', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'przerwa', detailsJson: '{}' } });
  let calls = 0;
  const generator = { generate: async () => { if (++calls === 1) throw new Error('test failure'); return { results: [{ lexical_sense_id: sense.id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(sense.id, position) })) }] }; } };
  const { service, worker, study } = services(prisma, generator);
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'preparing', generationJob: { create: { lexicalSenseIdsJson: JSON.stringify([sense.id]) } } } });
  assert.equal((await service.get(assignment.id)).finished, true);
  assert.equal(await prisma.exerciseGenerationJob.count(), 1);
  await worker.runNext();
  assert.equal((await service.get(assignment.id)).finished, true);
  assert.equal((await service.generationJobs()).length, 1);
  await prisma.clozeAssignment.update({ where: { id: assignment.id }, data: { status: 'preparing' } });
  await prisma.exerciseGenerationJob.update({ where: { assignmentId: assignment.id }, data: { status: 'queued' } });
  await worker.runNext();
  assert.equal((await service.get(assignment.id)).status, 'ready');
  assert.equal(await prisma.clozeExercise.count(), 4);
  await study.reset();
  assert.equal(await prisma.clozeAssignment.count(), 0);
  assert.equal(await prisma.clozeExercise.count(), 4);
  assert.equal(await prisma.exerciseGenerationJob.count(), 1);
}));

test('concurrent assignments cannot double-review the same meaning', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'przerwa', detailsJson: '{}' } });
  await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  const { service } = services(prisma, {});
  const a = await service.create('new'), b = await service.create('new');
  await service.answer(a.id, { eventId: randomUUID(), responses: { word: 'tregua' }, rating: Rating.Good, mistakeCount: 0 });
  await assert.rejects(() => service.answer(b.id, { eventId: randomUUID(), responses: { word: 'tregua' }, rating: Rating.Good, mistakeCount: 0 }), (error: any) => error.status === 409);
  assert.equal(await prisma.fsrsReview.count(), 1);
  assert.equal(await prisma.grammarObservation.count(), 1);
}));

test('migration preserves past cloze attempts and generation history', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'filippo-assignment-migration-'));
  const db = join(directory, 'test.db');
  const target = '20261209220000_cloze_assignment';
  try {
    const migrations = (await readdir(migrationRoot, { withFileTypes: true })).filter((x) => x.isDirectory()).map((x) => x.name).sort();
    for (const migration of migrations.filter((x) => x < target)) {
      const applied = spawnSync('sqlite3', ['-bail', db], { input: await readFile(join(migrationRoot, migration, 'migration.sql'), 'utf8',), encoding: 'utf8' });
      assert.equal(applied.status, 0, applied.stderr);
    }
    const fixture = `
      INSERT INTO "LexicalSense" ("id", "lexicalItem", "definition", "updatedAt") VALUES ('sense', 'tregua', 'pausa', 1000);
      INSERT INTO "ClozeExercise" ("id", "lexicalSenseId", "position", "contentJson", "createdAt") VALUES ('exercise', 'sense', 1, '{}', 1000);
      INSERT INTO "ClozeSession" ("id", "selectedIdsJson", "exerciseIdsJson", "status", "generationRequested", "generationProcessed", "generationTotal", "createdAt", "updatedAt") VALUES ('job', '["sense"]', '{"sense":"exercise"}', 'ready', 1, 1, 1, 2000, 3000);
      INSERT INTO "ClozeAttempt" ("eventId", "sessionId", "lexicalSenseId", "exerciseId", "position", "responseJson", "correct", "rating", "reviewedAt") VALUES ('event', 'job', 'sense', 'exercise', 0, '{"word":"tregua"}', 1, 3, 3000);
    `;
    const seeded = spawnSync('sqlite3', ['-bail', db], { input: fixture, encoding: 'utf8' });
    assert.equal(seeded.status, 0, seeded.stderr);
    const migrated = spawnSync('sqlite3', ['-bail', db], { input: await readFile(join(migrationRoot, target, 'migration.sql'), 'utf8'), encoding: 'utf8' });
    assert.equal(migrated.status, 0, migrated.stderr);
    const result = spawnSync('sqlite3', [db, 'SELECT eventId || ":" || assignmentId || ":" || rating FROM ClozeAttempt; SELECT id || ":" || status || ":" || total FROM ExerciseGenerationJob; PRAGMA foreign_key_check;'], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.trim().split('\n'), ['event:historical:event:3', 'job:ready:1']);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('reset during generation cancels the job and never writes its result', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'przerwa', detailsJson: '{}' } });
  let release!: () => void, entered!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const started = new Promise<void>((resolve) => { entered = resolve; });
  const generator = { generate: async () => { entered(); await gate; return { results: [{ lexical_sense_id: sense.id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(sense.id, position) })) }] }; } };
  const { service, worker, study } = services(prisma, generator);
  await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'preparing', generationJob: { create: { lexicalSenseIdsJson: JSON.stringify([sense.id]) } } } });
  const processing = worker.runNext();
  await started;
  await study.reset();
  release(); await processing;
  assert.equal(await prisma.clozeExercise.count(), 0);
  const job = await prisma.exerciseGenerationJob.findFirstOrThrow();
  assert.equal(job.status, 'failed');
  assert.equal(job.assignmentId, null);
}));

test('restarting a worker marks interrupted generation as failed but retains queued work', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'przerwa', detailsJson: '{}' } });
  const { service, store } = services(prisma, {});
  const first = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'preparing', generationJob: { create: { lexicalSenseIdsJson: JSON.stringify([sense.id]) } } } });
  const job = await prisma.exerciseGenerationJob.findUniqueOrThrow({ where: { assignmentId: first.id } });
  await prisma.exerciseGenerationJob.update({ where: { id: job.id }, data: { status: 'running' } });
  const second = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'preparing', generationJob: { create: { lexicalSenseIdsJson: JSON.stringify([sense.id]) } } } });
  await store.restart();
  assert.equal((await service.get(first.id)).finished, true);
  assert.equal((await service.get(second.id)).finished, true);
  assert.equal((await store.claimNext())?.assignmentId, second.id);
}));

test('simultaneous retries of the same answer do not duplicate reviews', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'przerwa', detailsJson: '{}' } });
  await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  const { service } = services(prisma, {});
  const assignment = await service.create('new');
  const payload = { eventId: randomUUID(), responses: { word: 'tregua' }, rating: Rating.Good, mistakeCount: 0 };
  const results = await Promise.allSettled([service.answer(assignment.id, payload), service.answer(assignment.id, payload)]);
  assert.ok(results.some((result) => result.status === 'fulfilled'));
  assert.equal(await prisma.fsrsReview.count(), 1);
  assert.equal(await prisma.clozeAttempt.count(), 1);
  assert.equal(await prisma.grammarObservation.count(), 1);
  const retry = await service.answer(assignment.id, payload);
  assert.equal(retry.accepted.correct, true);
}));

test('a stale failed assignment is not resumed after a later review of the meaning', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'penna', definition: 'x' } });
  await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  const stale = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'failed', reviewSnapshotJson: '[]', generationJob: { create: { lexicalSenseIdsJson: JSON.stringify([sense.id]), status: 'archived_failed', failuresJson: JSON.stringify({ [sense.id]: 'old error' }) } } } });
  const { service } = services(prisma, {});
  const fresh = await service.create('new');
  await service.answer(fresh.id, { eventId: randomUUID(), responses: { word: 'tregua' }, rating: Rating.Good, mistakeCount: 0 });
  assert.equal(await service.active(), null);
  const old = await service.get(stale.id);
  assert.equal(old.finished, true);
  assert.equal(old.current, null);
  assert.deepEqual(old.failures, {});
}));

test('all previously used exercises can be reused without creating a generation job', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'penna', definition: 'x' } });
  const existing = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  await prisma.clozeExerciseUsage.create({ data: { exerciseId: existing.id } });
  const { service, worker } = services(prisma, { generate: async () => { throw new Error('unexpected OpenAI call'); } });
  const assignment = await service.create('new');
  assert.equal(assignment.status, 'ready');
  assert.equal(assignment.current?.exerciseId, existing.id);
  assert.equal(await prisma.exerciseGenerationJob.count(), 0);
  await worker.runNext();
}));

test('a failed assignment uses a saved exercise without calling OpenAI', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'penna', definition: 'x' } });
  const saved = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  const old = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'failed', generationJob: { create: { lexicalSenseIdsJson: JSON.stringify([sense.id]), status: 'failed', failuresJson: JSON.stringify({ [sense.id]: 'old error' }) } } } });
  const { service } = services(prisma, {});
  const recovered = await service.get(old.id);
  assert.equal(recovered.status, 'ready');
  assert.equal(recovered.current?.exerciseId, saved.id);
  assert.deepEqual(recovered.failures, {});
  assert.equal((await service.retry(old.id)).status, 'ready');
}));

test('a queued historical job reuses an existing used exercise without calling OpenAI', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'penna', definition: 'x' } });
  const saved = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  await prisma.clozeExerciseUsage.create({ data: { exerciseId: saved.id } });
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'preparing', generationJob: { create: { lexicalSenseIdsJson: JSON.stringify([sense.id]) } } } });
  let calls = 0;
  const { worker, service } = services(prisma, { generate: async () => { calls++; throw new Error('unexpected OpenAI call'); } });
  await worker.runNext();
  assert.equal(calls, 0);
  assert.equal((await service.get(assignment.id)).current?.exerciseId, saved.id);
}));
