import { createTestDatabase, cleanupTestDatabase } from './helpers/neon-test-database';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { PrismaClient } from './helpers/neon-test-database';
import { Rating } from 'ts-fsrs';
import { ClozeService } from '../src/cloze/cloze.service';
import { PrismaExerciseJobStore } from '../src/cloze/prisma-exercise-job-store';
import { ExerciseGenerationWorker } from '../src/exercise-generation/exercise-generation.worker';
import { PrismaMeaningCatalog } from '../src/meaning-catalog/prisma-meaning-catalog';
import { PrismaExerciseCatalog } from '../src/exercise-catalog/prisma-exercise-catalog';
import { ExerciseContentValidator } from '../src/exercise-catalog/exercise-content';
import { exerciseFingerprint } from '../src/exercise-catalog/verification-eligibility';
import { DefaultAnswerEvaluator } from '../src/answer-evaluation/default-answer-evaluator';
import { FsrsReviewScheduler } from '../src/review-scheduler/fsrs-review-scheduler';
import { GrammarObservationsAdapter } from '../src/profile/grammar-observations.adapter';
import { makeFsrsService } from './helpers/fsrs-service';
import { makeStudyService } from './helpers/study-service';

async function database(fn: (prisma: PrismaClient) => Promise<void>) {
  const directory = await mkdtemp(join(tmpdir(), 'filippo-assignment-'));
  const oldUrl = process.env.DATABASE_URL;
  await createTestDatabase();
  let prisma: PrismaClient | undefined;
  try {
    prisma = new PrismaClient(); await fn(prisma);
  } finally { await prisma?.$disconnect(); await cleanupTestDatabase(); if (oldUrl === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = oldUrl; await rm(directory, { recursive: true, force: true }); }
}
function exercise(id: string, position: number) {
  return { exercise_id: `${id}-${position}`, task_type: 'fill_blank', lexical_sense_id: id, prompt: [{ text: 'La ' }, { gap_id: 'word' }, { text: ' è breve.' }], sentence_pl: 'Przerwa jest krótka.', hints: [], intent: 'practice', difficulty: 'easy', gaps: ['word'], answer_keys: { main: { fragments: { word: 'tregua' } } }, success_checks_by_answer_key: { main: [{ taxonomy_node_id: 'CAT-01-CON-02-VAR-002', evidence_class: 'direct' }] }, primary_grammar_target: { taxonomy_node_id: 'CAT-01-CON-02-VAR-002' } };
}
async function approveFixtures(prisma: PrismaClient) {
  const rows = await prisma.clozeExercise.findMany({ include: { lexicalSense: true } });
  for (const row of rows) await prisma.exerciseVerification.upsert({ where: { exerciseId: row.id }, create: { exerciseId: row.id, contentHash: exerciseFingerprint(row), status: 'ok' }, update: { contentHash: exerciseFingerprint(row), status: 'ok' } });
}
function services(prisma: PrismaClient, generator: any) {
  const fsrs = makeFsrsService(prisma as never), study = makeStudyService(prisma as never, fsrs);
  const catalog = new PrismaExerciseCatalog(prisma as never);
  const service = new ClozeService(prisma as never, new FsrsReviewScheduler(prisma as never, fsrs), study, new GrammarObservationsAdapter(), catalog, new PrismaMeaningCatalog(prisma as never), new ExerciseContentValidator(), new DefaultAnswerEvaluator());
  const store = new PrismaExerciseJobStore(prisma as never);
  return { service, worker: new ExerciseGenerationWorker(store, catalog, generator, new ExerciseContentValidator()), store, study };
}

test('existing assignments require current approval to display and submit an exercise', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'przerwa' } });
  const row = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, exerciseId: row.id, kind: 'new', status: 'ready' } });
  const { service } = services(prisma, {});
  const answer = { eventId: randomUUID(), responses: { word: 'tregua' }, rating: Rating.Good };
  assert.equal((await service.get(assignment.id)).current, null);
  assert.equal((await service.active())?.status, 'queued');
  await assert.rejects(service.answer(assignment.id, answer), /weryfikację/);
  await approveFixtures(prisma);
  assert.equal((await service.get(assignment.id)).current?.exerciseId, row.id);
  await prisma.clozeExercise.update({ where: { id: row.id }, data: { contentJson: JSON.stringify({ ...exercise(sense.id, 1), sentence_pl: 'Zmienione zdanie.' }) } });
  assert.equal((await service.get(assignment.id)).current, null);
  await assert.rejects(service.answer(assignment.id, answer), /weryfikację/);
  await approveFixtures(prisma);
  assert.equal((await service.answer(assignment.id, answer)).accepted.correct, true);
  await prisma.clozeExercise.update({ where: { id: row.id }, data: { contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  assert.equal((await service.answer(assignment.id, answer)).accepted.correct, true);
}));

test('cloze selection skips meanings without valid exercises while keeping queue order', async () => database(async (prisma) => {
  const missing = await prisma.lexicalSense.create({ data: { lexicalItem: 'uno', definition: 'primo' } });
  const first = await prisma.lexicalSense.create({ data: { lexicalItem: 'due', definition: 'secondo' } });
  const second = await prisma.lexicalSense.create({ data: { lexicalItem: 'tre', definition: 'terzo' } });
  for (const sense of [first, second]) await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  await approveFixtures(prisma);
  const { study } = services(prisma, {});
  assert.deepEqual(await study.selectForCloze(2, 'new', true), [
    { lexicalSenseId: first.id, kind: 'new' }, { lexicalSenseId: second.id, kind: 'new' },
  ]);
  assert.deepEqual(await study.selectForCloze(1, 'new', false), [{ lexicalSenseId: missing.id, kind: 'new' }]);
}));

test('combined candidate query preserves review priority and skips unready meanings', async () => database(async (prisma) => {
  const missing = await prisma.lexicalSense.create({ data: { lexicalItem: 'uno', definition: 'primo' } });
  const due = await prisma.lexicalSense.create({ data: { lexicalItem: 'due', definition: 'secondo' } });
  const fresh = await prisma.lexicalSense.create({ data: { lexicalItem: 'tre', definition: 'terzo' } });
  for (const sense of [due, fresh]) await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  const fsrs = makeFsrsService(prisma as never);
  for (const [index, sense] of [missing, due].entries()) {
    await fsrs.applyReview({ reviewEventId: randomUUID(), lexicalSenseId: sense.id, rating: Rating.Good, reviewedAt: new Date(Date.now() - 86400000) });
    const state = await prisma.fsrsState.findFirstOrThrow({ where: { lexicalSenseId: sense.id } });
    const card = JSON.parse(state.schedulerData!); card.dueAt = new Date(Date.now() - (2 - index) * 1000).toISOString();
    await prisma.fsrsState.update({ where: { id: state.id }, data: { dueAt: new Date(card.dueAt), schedulerData: JSON.stringify(card) } });
  }
  await approveFixtures(prisma);
  const study = makeStudyService(prisma as never, fsrs);
  for (const mode of ['all', 'review', 'new'] as const) {
    const expected = (await study.selectForCloze(1, mode, true))[0];
    const actual = (await study.nextClozeCandidate(mode, new Date())).candidate;
    assert.deepEqual(actual && { lexicalSenseId: actual.lexicalSenseId, kind: actual.kind }, expected);
  }
}));

test('answer and next assignment can be retried without duplicate progress or assignments', async () => database(async (prisma) => {
  for (const word of ['uno', 'due']) {
    const sense = await prisma.lexicalSense.create({ data: { lexicalItem: word, definition: word, detailsJson: JSON.stringify({ glosses_pl: [word + '-odpowiednik'] }) } });
    await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  }
  await approveFixtures(prisma);
  const { service } = services(prisma, {});
  const first = await service.create('new');
  assert.ok(['uno', 'due'].includes(first.current!.lexicalItem));
  assert.equal((await service.get(first.id)).current?.lexicalItem, first.current!.lexicalItem);
  assert.deepEqual(first.current!.glossesPl, [first.current!.lexicalItem + '-odpowiednik']);
  assert.deepEqual((await service.get(first.id)).current?.glossesPl, first.current!.glossesPl);
  const payload = { eventId: randomUUID(), responses: { word: 'tregua' }, rating: Rating.Good, mistakeCount: 0, advance: true, advanceMode: 'all' };
  const simultaneous = await Promise.allSettled([service.answer(first.id, payload), service.answer(first.id, payload)]);
  const completed = simultaneous.filter((item): item is PromiseFulfilledResult<Awaited<ReturnType<typeof service.answer>>> => item.status === 'fulfilled');
  assert.ok(completed.length > 0);
  const result = completed[0].value;
  assert.ok(result.next?.current);
  assert.ok(completed.every((item) => item.value.next?.id === result.next?.id));
  const retry = await service.answer(first.id, payload);
  assert.equal(retry.next?.id, result.next?.id);
  const concurrent = await Promise.all([service.answer(first.id, payload), service.answer(first.id, payload)]);
  assert.ok(concurrent.every((item) => item.next?.id === result.next?.id));
  assert.equal(await prisma.clozeAssignment.count(), 2);
  assert.equal(await prisma.fsrsReview.count(), 1);
}));

test('automatic continuation in review mode does not start an unconfirmed new meaning', async () => database(async (prisma) => {
  for (const word of ['uno', 'due']) {
    const sense = await prisma.lexicalSense.create({ data: { lexicalItem: word, definition: word } });
    await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  }
  await approveFixtures(prisma);
  const { service } = services(prisma, {});
  const first = await service.create('new');
  const result = await service.answer(first.id, { eventId: randomUUID(), responses: { word: 'tregua' }, rating: Rating.Good, advance: true, advanceMode: 'review' });
  assert.equal(result.next, null);
  assert.equal(await prisma.clozeAssignment.count(), 1);
  assert.equal(await prisma.grammarObservation.count(), 0);
}));

test('ready counts exclude invalid exercises and update after an exercise changes', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'uno', definition: 'primo' } });
  const row = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: '{}' } });
  await approveFixtures(prisma);
  const { study } = services(prisma, {});
  assert.equal((await study.clozeOverview()).newCount, 0);
  await prisma.clozeExercise.update({ where: { id: row.id }, data: { contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  await approveFixtures(prisma);
  assert.equal((await study.clozeOverview()).newCount, 1);
  await prisma.clozeExercise.update({ where: { id: row.id }, data: { contentJson: '{}' } });
  assert.equal((await study.clozeOverview()).newCount, 0);
}));

test('counters remain readable with incomplete FSRS state but starting study rejects it', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'uno', definition: 'primo' } });
  await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  await prisma.fsrsState.create({ data: { learnerId: 'local', lexicalSenseId: sense.id, dueAt: new Date(Date.now() - 1000), schedulerData: null, configRevision: null } });
  await approveFixtures(prisma);
  const { study, service } = services(prisma, {});
  assert.equal((await study.clozeOverview()).dueCount, 1);
  await assert.rejects(() => service.create('review'), /Starszy stan FSRS wymaga migracji/);
}));

test('answer initializes missing FSRS configuration inside the atomic write', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'uno', definition: 'primo' } });
  const row = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, exerciseId: row.id, kind: 'new', status: 'ready' } });
  await approveFixtures(prisma);
  const { service } = services(prisma, {});
  await service.answer(assignment.id, { eventId: randomUUID(), responses: { word: 'tregua' }, rating: Rating.Good, mistakeCount: 0 });
  assert.equal(await prisma.fsrsConfigRevision.count(), 1);
  assert.equal(await prisma.fsrsState.count(), 1);
  assert.equal(await prisma.fsrsReview.count(), 1);
}));

test('vocabulary-only answers update FSRS without a grammar observation and can be retried', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'fermezza', definition: 'decisione' } });
  const content = { ...exercise(sense.id, 1), primary_grammar_target: null, success_checks_by_answer_key: { main: [] } };
  const row = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(content) } });
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, exerciseId: row.id, kind: 'new', status: 'ready' } });
  await approveFixtures(prisma);
  const { service } = services(prisma, {});
  const answer = { eventId: randomUUID(), responses: { word: 'tregua' }, rating: Rating.Good, mistakeCount: 0 };
  assert.equal((await service.answer(assignment.id, answer)).accepted.correct, true);
  assert.equal((await service.answer(assignment.id, answer)).accepted.correct, true);
  assert.equal(await prisma.fsrsReview.count(), 1);
  assert.equal(await prisma.fsrsState.count(), 1);
  assert.equal(await prisma.clozeAttempt.count(), 1);
  assert.equal(await prisma.grammarObservation.count(), 0);
}));

test('a failed grammar write rolls back the FSRS review and assignment', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'uno', definition: 'primo' } });
  const row = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, exerciseId: row.id, kind: 'new', status: 'ready' } });
  const eventId = randomUUID();
  await prisma.grammarObservation.create({ data: { eventId, taxonomyNodeId: 'CAT-01-CON-02-VAR-002', outcome: 'correct', weight: 1, mistakeCount: 0, observedAt: new Date().toISOString() } });
  await approveFixtures(prisma);
  const { service } = services(prisma, {});
  await assert.rejects(() => service.answer(assignment.id, { eventId, responses: { word: 'tregua' }, rating: Rating.Good, mistakeCount: 0 }));
  assert.equal(await prisma.fsrsState.count(), 0);
  assert.equal(await prisma.fsrsReview.count(), 0);
  assert.equal(await prisma.clozeAttempt.count(), 0);
  assert.equal((await prisma.clozeAssignment.findUniqueOrThrow({ where: { id: assignment.id } })).status, 'ready');
}));

test('combined cloze write produces the same FSRS card as the standard scheduler', async () => database(async (prisma) => {
  const clozeSense = await prisma.lexicalSense.create({ data: { lexicalItem: 'uno', definition: 'primo' } });
  const referenceSense = await prisma.lexicalSense.create({ data: { lexicalItem: 'due', definition: 'secondo' } });
  const row = await prisma.clozeExercise.create({ data: { lexicalSenseId: clozeSense.id, position: 1, contentJson: JSON.stringify(exercise(clozeSense.id, 1)) } });
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: clozeSense.id, exerciseId: row.id, kind: 'new', status: 'ready' } });
  const fsrs = makeFsrsService(prisma as never);
  await fsrs.updateConfig({ enableFuzz: false });
  await approveFixtures(prisma);
  const { service } = services(prisma, {});
  const eventId = randomUUID();
  await service.answer(assignment.id, { eventId, responses: { word: 'tregua' }, rating: Rating.Good, mistakeCount: 0 });
  const review = await prisma.fsrsReview.findUniqueOrThrow({ where: { reviewEventId: `cloze:${eventId}` } });
  const reference = await fsrs.applyReview({ reviewEventId: randomUUID(), lexicalSenseId: referenceSense.id, rating: Rating.Good, reviewedAt: review.reviewedAt });
  const clozeCard = JSON.parse(review.cardJson); const referenceCard = JSON.parse(JSON.stringify(reference.card));
  delete clozeCard.cardId; delete referenceCard.cardId;
  assert.deepEqual(clozeCard, referenceCard);
}));

test('combined cloze write matches the standard scheduler for an existing FSRS card', async () => database(async (prisma) => {
  const clozeSense = await prisma.lexicalSense.create({ data: { lexicalItem: 'uno', definition: 'primo' } });
  const referenceSense = await prisma.lexicalSense.create({ data: { lexicalItem: 'due', definition: 'secondo' } });
  const row = await prisma.clozeExercise.create({ data: { lexicalSenseId: clozeSense.id, position: 1, contentJson: JSON.stringify(exercise(clozeSense.id, 1)) } });
  const fsrs = makeFsrsService(prisma as never);
  await fsrs.updateConfig({ enableFuzz: false });
  const firstAt = new Date(Date.now() - 86400000), initialId = randomUUID();
  await fsrs.applyReview({ reviewEventId: initialId, lexicalSenseId: clozeSense.id, rating: Rating.Good, reviewedAt: firstAt });
  await fsrs.applyReview({ reviewEventId: randomUUID(), lexicalSenseId: referenceSense.id, rating: Rating.Good, reviewedAt: firstAt });
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: clozeSense.id, exerciseId: row.id, kind: 'due', status: 'ready', reviewSnapshotJson: JSON.stringify([initialId]) } });
  await approveFixtures(prisma);
  const { service } = services(prisma, {});
  const eventId = randomUUID();
  await service.answer(assignment.id, { eventId, responses: { word: 'tregua' }, rating: Rating.Hard, mistakeCount: 0 });
  const review = await prisma.fsrsReview.findUniqueOrThrow({ where: { reviewEventId: `cloze:${eventId}` } });
  const reference = await fsrs.applyReview({ reviewEventId: randomUUID(), lexicalSenseId: referenceSense.id, rating: Rating.Hard, reviewedAt: review.reviewedAt });
  const clozeCard = JSON.parse(review.cardJson); const referenceCard = JSON.parse(JSON.stringify(reference.card));
  delete clozeCard.cardId; delete referenceCard.cardId;
  assert.deepEqual(clozeCard, referenceCard);
}));

test('assignment returns the Polish definition belonging to its exact meaning', async () => database(async (prisma) => {
  const first = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'cessate il fuoco', detailsJson: JSON.stringify({ definition_pl: 'zawieszenie broni', glosses_pl: ['rozejm'] }) } });
  const second = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'pausa', detailsJson: JSON.stringify({ definition_pl: 'chwila wytchnienia', glosses_pl: [' wytchnienie ', '', 42, 'przerwa'] }) } });
  const row = await prisma.clozeExercise.create({ data: { lexicalSenseId: second.id, position: 1, contentJson: JSON.stringify(exercise(second.id, 1)) } });
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: second.id, exerciseId: row.id, kind: 'new', status: 'ready' } });
  await approveFixtures(prisma);
  const { service } = services(prisma, {});
  assert.equal((await service.get(assignment.id)).current?.meaningPl, 'chwila wytchnienia');
  assert.equal((await service.get(assignment.id)).current?.lexicalItem, 'tregua');
  assert.deepEqual((await service.get(assignment.id)).current?.glossesPl, ['wytchnienie', 'przerwa']);
  await prisma.lexicalSense.update({ where: { id: second.id }, data: { detailsJson: '{}' } });
  assert.equal((await service.get(assignment.id)).current?.meaningPl, null);
  assert.deepEqual((await service.get(assignment.id)).current?.glossesPl, []);
  assert.notEqual(first.id, second.id);
}));

test('one assignment records each FSRS review and only the first grammar observation that day', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'przerwa', detailsJson: '{}' } });
  for (const position of [1, 2]) await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position, contentJson: JSON.stringify(exercise(sense.id, position)) } });
  await approveFixtures(prisma);
  const { service, study } = services(prisma, {});
  const first = await service.create('new');
  assert.equal(first.status, 'ready');
  assert.deepEqual(first, await service.get(first.id));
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
  const ensureDailyPlan = study.ensureDailyPlan.bind(study);
  study.ensureDailyPlan = async () => { throw new Error('Dzienna paczka niedostępna'); };
  await service.answer(second.id, secondPayload);
  study.ensureDailyPlan = ensureDailyPlan;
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
  assert.equal((await service.get(assignment.id)).status, 'queued');
  await approveFixtures(prisma);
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
  await approveFixtures(prisma);
  const { service } = services(prisma, {});
  const a = await service.create('new'), b = await service.create('new');
  await service.answer(a.id, { eventId: randomUUID(), responses: { word: 'tregua' }, rating: Rating.Good, mistakeCount: 0 });
  await assert.rejects(() => service.answer(b.id, { eventId: randomUUID(), responses: { word: 'tregua' }, rating: Rating.Good, mistakeCount: 0 }), (error: any) => error.status === 409);
  assert.equal(await prisma.fsrsReview.count(), 1);
  assert.equal(await prisma.grammarObservation.count(), 1);
}));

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

test('an expired interrupted generation fails without disturbing queued work', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'przerwa', detailsJson: '{}' } });
  const { store } = services(prisma, {});
  const first = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'preparing', generationJob: { create: { lexicalSenseIdsJson: JSON.stringify([sense.id]), status: 'running', leaseUntil: new Date(0) } } } });
  const firstJob = await prisma.exerciseGenerationJob.findUniqueOrThrow({ where: { assignmentId: first.id } });
  const second = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'preparing', generationJob: { create: { lexicalSenseIdsJson: JSON.stringify([sense.id]) } } } });
  assert.equal(await store.claimNext(firstJob.id), null);
  assert.equal((await prisma.exerciseGenerationJob.findUniqueOrThrow({ where: { id: firstJob.id } })).status, 'failed');
  assert.equal((await store.claimNext())?.assignmentId, second.id);
}));

test('simultaneous retries of the same answer do not duplicate reviews', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'przerwa', detailsJson: '{}' } });
  await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  await approveFixtures(prisma);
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
  await approveFixtures(prisma);
  const { service } = services(prisma, {});
  const fresh = await service.create('new');
  await service.answer(fresh.id, { eventId: randomUUID(), responses: { word: 'tregua' }, rating: Rating.Good, mistakeCount: 0 });
  assert.equal(await service.active(), null);
  const old = await service.get(stale.id);
  assert.equal(old.finished, true);
  assert.equal(old.current, null);
  assert.deepEqual(old.failures, {});
}));

test('an exhausted pool is not silently reused', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'penna', definition: 'x' } });
  const existing = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  await prisma.clozeExerciseUsage.create({ data: { exerciseId: existing.id } });
  await approveFixtures(prisma);
  const { service } = services(prisma, {});
  await assert.rejects(() => service.create('new'), /Nie ma teraz dostępnych znaczeń/);
}));

test('a failed assignment uses a saved exercise without calling OpenAI', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'penna', definition: 'x' } });
  const saved = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  const old = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'failed', generationJob: { create: { lexicalSenseIdsJson: JSON.stringify([sense.id]), status: 'failed', failuresJson: JSON.stringify({ [sense.id]: 'old error' }) } } } });
  await approveFixtures(prisma);
  const { service } = services(prisma, {});
  const recovered = await service.get(old.id);
  assert.equal(recovered.status, 'ready');
  assert.equal(recovered.current?.exerciseId, saved.id);
  assert.deepEqual(recovered.failures, {});
  assert.equal((await service.retry(old.id)).status, 'ready');
}));

test('a historical job does not reuse an exhausted exercise', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'penna', definition: 'x' } });
  const saved = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  await prisma.clozeExerciseUsage.create({ data: { exerciseId: saved.id } });
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'preparing', generationJob: { create: { lexicalSenseIdsJson: JSON.stringify([sense.id]) } } } });
  let calls = 0;
  const { worker } = services(prisma, { generate: async () => { calls++; throw new Error('unexpected OpenAI call'); } });
  await worker.runNext();
  assert.equal(calls, 0);
  assert.equal((await prisma.clozeAssignment.findUniqueOrThrow({ where: { id: assignment.id } })).status, 'failed');
}));

test('Again resets the exercise progress, including a later attempt on a successful day', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'gatto', definition: 'kot' } });
  const first = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  const second = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 2, contentJson: JSON.stringify(exercise(sense.id, 2)) } });
  const base = Date.now() - 10 * 86400000;
  const day = (offset: number, minute = 0) => new Date(base + offset * 86400000 + minute * 60000);
  await prisma.clozeExerciseUsage.create({ data: { exerciseId: first.id, usedAt: day(0) } });
  const attempt = async (when: Date, rating: number, correct = true) => {
    const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, exerciseId: first.id, kind: 'due', status: 'answered', createdAt: when } });
    await prisma.clozeAttempt.create({ data: { eventId: randomUUID(), assignmentId: assignment.id, lexicalSenseId: sense.id, exerciseId: first.id, responseJson: '{}', correct, rating, reviewedAt: when } });
  };
  await attempt(day(0), Rating.Good);
  await attempt(day(1), Rating.Good);
  await attempt(day(1, 1), Rating.Again);
  await approveFixtures(prisma);
  const { study, service } = services(prisma, {});
  assert.equal((await study.nextClozeCandidate('new', day(2))).candidate!.last?.successfulDays, 0);
  assert.equal((await service.create('new')).current?.exerciseId, first.id);
  await attempt(day(2), Rating.Hard, false);
  await attempt(day(2, 1), Rating.Good);
  await attempt(day(3), Rating.Good);
  assert.equal((await study.nextClozeCandidate('new', day(4))).candidate!.last?.successfulDays, 2);
  await attempt(day(4), Rating.Easy);
  assert.equal((await study.nextClozeCandidate('new', day(4, 1))).candidate!.last?.successfulDays, 3);
  assert.equal((await service.create('new')).current?.exerciseId, second.id);
  await prisma.clozeExercise.delete({ where: { id: second.id } });
  assert.equal((await study.clozeOverview()).newCount, 0, 'an exhausted pool is unavailable after three days');
  await attempt(new Date(Date.now() - 60000), Rating.Again);
  assert.equal((await study.clozeOverview()).newCount, 1, 'Again makes the current exercise available again');
}));

test('context stays until three successful days, then changes and reset starts a new cycle', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'gatto', definition: 'kot' } });
  const first = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  const second = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 2, contentJson: JSON.stringify(exercise(sense.id, 2)) } });
  const base = Date.now() - 6 * 86400000;
  const day = (offset: number, minute = 0) => new Date(base + offset * 86400000 + minute * 60000);
  await prisma.clozeExerciseUsage.create({ data: { exerciseId: first.id, usedAt: day(0) } });
  const attempt = async (when: Date, correct: boolean) => {
    const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, exerciseId: first.id, kind: 'due', status: 'answered', createdAt: when } });
    await prisma.clozeAttempt.create({ data: { eventId: randomUUID(), assignmentId: assignment.id, lexicalSenseId: sense.id, exerciseId: first.id, responseJson: '{}', correct, rating: correct ? Rating.Good : Rating.Again, reviewedAt: when } });
  };
  await attempt(day(0), true);
  await attempt(day(1), false);
  await attempt(day(1, 1), true);
  await attempt(day(2), true);
  await approveFixtures(prisma);
  const { study, service } = services(prisma, {});
  let candidate = (await study.nextClozeCandidate('new', day(2, 2))).candidate!;
  assert.equal(candidate.last?.successfulDays, 2, 'positive ratings after Again count on distinct days');
  await attempt(day(3), true);
  candidate = (await study.nextClozeCandidate('new', day(3, 2))).candidate!;
  assert.equal(candidate.last?.successfulDays, 3);
  const next = await service.create('new');
  assert.equal(next.current?.exerciseId, second.id, 'the context changes on a subsequent day');
  await attempt(new Date(Date.now() - 60000), true);
  const sameDay = await service.create('new');
  assert.equal(sameDay.current?.exerciseId, first.id, 'the context stays unchanged for the rest of the same day');
  await service.resetExerciseUsage();
  const reset = await service.create('new');
  assert.equal(reset.current?.exerciseId, first.id, 'reset starts a new cycle despite preserved attempt history');
  assert.equal(await prisma.clozeAttempt.count(), 6);
}));

test('previously validated split contractions are excluded after validation revision changes', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'dare voce', definition: 'wyrażać' } });
  const bad = { ...exercise(sense.id, 1), prompt: [{ text: 'Danno voce ' }, { gap_id: 'word' }, { text: ' i lavoratori.' }], answer_keys: { main: { fragments: { word: 'a' } } } };
  const row = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(bad) } });
  await prisma.clozeExercise.update({ where: { id: row.id }, data: { validationRevision: 1 } });
  await approveFixtures(prisma);
  const { study } = services(prisma, {});
  assert.equal((await study.clozeOverview()).newCount, 0);
  assert.equal((await prisma.clozeExercise.findUniqueOrThrow({ where: { id: row.id } })).validationRevision, -3);
}));

test('answer with a straight apostrophe is saved as correct when the key uses a typographic one', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'ognintorno', definition: 'dovunque intorno' } });
  const content = exercise(sense.id, 1);
  content.answer_keys.main.fragments.word = 'd’ognintorno';
  const row = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(content) } });
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, exerciseId: row.id, kind: 'new', status: 'ready' } });
  await approveFixtures(prisma);
  const { service } = services(prisma, {});
  const result = await service.answer(assignment.id, { eventId: randomUUID(), responses: { word: "d'ognintorno" }, rating: Rating.Good, mistakeCount: 0 });
  assert.equal(result.accepted.correct, true);
  assert.equal((await prisma.clozeAttempt.findFirstOrThrow()).correct, true);
}));
