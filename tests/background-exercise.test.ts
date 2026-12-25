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
import { PrismaBackgroundBatchStore } from '../src/exercise-generation/prisma-background-batch-store';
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
import { approveExercises } from './helpers/approved-exercises';

const validInput = { prepare: async () => ({ lexical_senses: [] }) };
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
function services(prisma: PrismaClient, generator: any) {
  const fsrs = makeFsrsService(prisma as never), study = makeStudyService(prisma as never, fsrs);
  const catalog = new PrismaExerciseCatalog(prisma as never);
  const service = new ClozeService(prisma as never, new FsrsReviewScheduler(prisma as never, fsrs), study, new GrammarObservationsAdapter(), catalog, new PrismaMeaningCatalog(prisma as never), new ExerciseContentValidator(), new DefaultAnswerEvaluator());
  const store = new PrismaExerciseJobStore(prisma as never);
  return { service, worker: new ExerciseGenerationWorker(store, catalog, generator, new ExerciseContentValidator()), store, study };
}


import { CloudExerciseBatchService } from '../src/background-tasks/exercise-batch.service';
import { BackgroundResponsePending } from '../src/exercise-generation/exercise-generator.port';

test('concurrent workers admit at most two batches until a response finishes', async () => database(async (prisma) => {
  const batches = await Promise.all(Array.from({ length: 5 }, (_, i) => prisma.backgroundExerciseBatch.create({ data: { status: 'queued', total: 1, lexicalSenseIdsJson: JSON.stringify([`sense-${i}`]) } })));
  const seen: string[] = [];
  const generator = { generate: async (ids: string[], options: any) => { seen.push(ids[0]); await options.onResponseId(`response-${ids[0]}`); throw new BackgroundResponsePending(); } };
  const service = new CloudExerciseBatchService(prisma as never, generator as never, {} as never);
  await Promise.all(batches.map(batch => service.run(batch.id)));
  assert.equal(seen.length, 2);
  assert.equal(await prisma.backgroundExerciseBatch.count({ where: { status: 'waiting' } }), 2);
  assert.equal(await prisma.backgroundExerciseBatch.count({ where: { status: 'queued' } }), 3);
  const done = await prisma.backgroundExerciseBatch.findFirstOrThrow({ where: { status: 'waiting' } });
  await prisma.backgroundExerciseBatch.update({ where: { id: done.id }, data: { status: 'ready' } });
  const queued = await prisma.backgroundExerciseBatch.findFirstOrThrow({ where: { status: 'queued' } });
  await service.run(queued.id);
  assert.equal(seen.length, 3);
  assert.equal(await prisma.backgroundExerciseBatch.count({ where: { status: 'waiting' } }), 2);
}));

test('learning chooses an already prepared meaning ahead of one waiting for generation', async () => database(async (prisma) => {
  const first = await prisma.lexicalSense.create({ data: { lexicalItem: 'unready', definition: 'x' } });
  const second = await prisma.lexicalSense.create({ data: { lexicalItem: 'ready', definition: 'x' } });
  await prisma.clozeExercise.create({ data: { lexicalSenseId: second.id, position: 1, contentJson: JSON.stringify(exercise(second.id, 1)) } });
  await approveExercises(prisma);
  const { service } = services(prisma, {});
  const assignment = await service.create('new');
  assert.equal(assignment.status, 'ready');
  assert.equal(assignment.current?.exercise.lexical_sense_id, second.id);
  assert.notEqual(assignment.current?.exercise.lexical_sense_id, first.id);
}));

test('invalid saved exercises are excluded from both the counter and selection', async () => database(async (prisma) => {
  const invalid = await prisma.lexicalSense.create({ data: { lexicalItem: 'invalid', definition: 'x' } });
  const valid = await prisma.lexicalSense.create({ data: { lexicalItem: 'valid', definition: 'x' } });
  await prisma.clozeExercise.create({ data: { lexicalSenseId: invalid.id, position: 1, contentJson: '{}' } });
  await prisma.clozeExercise.create({ data: { lexicalSenseId: valid.id, position: 1, contentJson: JSON.stringify(exercise(valid.id, 1)) } });
  await approveExercises(prisma);
  const { study, service } = services(prisma, {});
  assert.equal((await study.clozeOverview()).newCount, 1);
  assert.deepEqual(await study.selectForCloze(5, 'new', true), [{ lexicalSenseId: valid.id, kind: 'new' }]);
  assert.equal((await service.create('new')).current?.exercise.lexical_sense_id, valid.id);
}));

test('an on-demand job waits for an existing background batch instead of duplicating the request', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'test', definition: 'x' } });
  const background = await prisma.backgroundExerciseBatch.create({ data: { lexicalSenseIdsJson: JSON.stringify([sense.id]), total: 1 } });
  let requests = 0;
  const generator = { generate: async (ids: string[]) => { requests++; return { results: ids.map((id) => ({ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(id, position) })) })) }; } };
  const { service, worker } = services(prisma, generator);
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'preparing', generationJob: { create: { lexicalSenseIdsJson: JSON.stringify([sense.id]) } } } });
  await worker.runNext();
  assert.equal(requests, 0);
  assert.equal((await service.get(assignment.id)).finished, true);
  await prisma.backgroundExerciseBatch.update({ where: { id: background.id }, data: { status: 'failed' } });
  await worker.runNext();
  assert.equal(requests, 1);
  assert.equal((await service.get(assignment.id)).status, 'queued');
  await approveExercises(prisma);
  assert.equal((await service.get(assignment.id)).status, 'ready');
}));

test('archived failed job is hidden from history but remains retryable', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'retry', definition: 'x' } });
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'failed', generationJob: { create: { lexicalSenseIdsJson: JSON.stringify([sense.id]), status: 'archived_failed', failuresJson: JSON.stringify({ [sense.id]: 'old error' }) } } } });
  const { service } = services(prisma, {});
  assert.deepEqual(await service.generationJobs(), []);
  await service.retry(assignment.id);
  const history = await service.generationJobs() as any[];
  assert.equal(history.length, 1);
  assert.equal(history[0].status, 'queued');
}));

test('cloud batch saves valid exercises and marks an invalid slot as partial', async () => database(async prisma => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'casa', definition: 'dom' } });
  const batch = await prisma.backgroundExerciseBatch.create({ data: { lexicalSenseIdsJson: JSON.stringify([sense.id]), total: 1, status: 'queued' } });
  const generator = { generate: async () => ({ results: [{ lexical_sense_id: sense.id, slots: [1, 2, 3, 4].map(position => position === 4 ? { position, failure: { reason: 'błąd walidacji' } } : { position, exercise: exercise(sense.id, position) }) }] }) };
  const store = new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator());
  await new CloudExerciseBatchService(prisma as never, generator as never, store).run(batch.id);
  assert.equal(await prisma.clozeExercise.count({ where: { lexicalSenseId: sense.id } }), 3);
  assert.equal((await prisma.backgroundExerciseBatch.findUniqueOrThrow({ where: { id: batch.id } })).status, 'partial');
  const { service } = services(prisma, {});
  assert.equal((await service.generationJobs() as any[])[0].status, 'partial');
}));

test('cloud batch cannot duplicate exercises added while generation was running', async () => database(async prisma => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'casa', definition: 'dom' } });
  const batch = await prisma.backgroundExerciseBatch.create({ data: { lexicalSenseIdsJson: JSON.stringify([sense.id]), total: 1, status: 'queued' } });
  let release!: () => void, entered!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const started = new Promise<void>(resolve => { entered = resolve; });
  const generator = { generate: async () => { entered(); await gate; return { results: [{ lexical_sense_id: sense.id, slots: [{ position: 1, exercise: exercise(sense.id, 1) }] }] }; } };
  const store = new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator());
  const running = new CloudExerciseBatchService(prisma as never, generator as never, store).run(batch.id);
  await started;
  await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  release(); await running;
  assert.equal(await prisma.clozeExercise.count({ where: { lexicalSenseId: sense.id } }), 1);
}));

test('cloud batch releases an old failed assignment only after verification', async () => database(async prisma => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'casa', definition: 'dom' } });
  const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'failed' } });
  const batch = await prisma.backgroundExerciseBatch.create({ data: { lexicalSenseIdsJson: JSON.stringify([sense.id]), total: 1, status: 'queued' } });
  const generator = { generate: async () => ({ results: [{ lexical_sense_id: sense.id, slots: [{ position: 1, exercise: exercise(sense.id, 1) }] }] }) };
  await new CloudExerciseBatchService(prisma as never, generator as never, new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator())).run(batch.id);
  assert.equal((await prisma.clozeAssignment.findUniqueOrThrow({ where: { id: assignment.id } })).status, 'failed');
  await approveExercises(prisma);
  assert.equal((await services(prisma, {}).service.get(assignment.id)).status, 'ready');
}));
