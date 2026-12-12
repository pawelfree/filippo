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
import { BackgroundExerciseWorker } from '../src/exercise-generation/background-exercise.worker';
import { PrismaBackgroundBatchStore } from '../src/exercise-generation/prisma-background-batch-store';
import { BackgroundResponseUnavailable } from '../src/exercise-generation/exercise-generator.port';
import { ExerciseGenerator } from '../src/exercise-generation/openai-exercise-generator';
import { PrismaGenerationContext } from './helpers/prisma-generation-context';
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


test('background generation visits zero-exercise meanings in batches of at most ten', async () => database(async (prisma) => {
  const ids: string[] = [];
  for (let i = 0; i < 23; i++) ids.push((await prisma.lexicalSense.create({ data: { lexicalItem: `test-${i}`, definition: 'przerwa', detailsJson: '{}' } })).id);
  const existing = await prisma.lexicalSense.create({ data: { lexicalItem: 'existing', definition: 'x' } });
  await prisma.clozeExercise.create({ data: { lexicalSenseId: existing.id, position: 1, contentJson: '{}' } });
  const batches: string[][] = [];
  const generator = { generate: async (selected: string[]) => { batches.push(selected); return { results: selected.map((id) => ({ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(id, position) })) })) }; } };
  const worker = new BackgroundExerciseWorker(new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator()), generator as never, validInput);
  await worker.runCycle();
  assert.deepEqual(batches.map((batch) => batch.length), [10, 10, 3]);
  assert.equal(new Set(batches.flat()).size, 23);
  assert.equal(await prisma.clozeExercise.count(), 93);
  await worker.runCycle();
  assert.equal(batches.length, 3);
}));

test('a partially invalid OpenAI batch saves valid meanings and retries only missing ones', async () => database(async (prisma) => {
  const first = await prisma.lexicalSense.create({ data: { lexicalItem: 'one', definition: 'x' } });
  const second = await prisma.lexicalSense.create({ data: { lexicalItem: 'two', definition: 'y' } });
  const oldFetch = globalThis.fetch, oldKey = process.env.OPENAI_API_KEY, oldInfo = console.info;
  process.env.OPENAI_API_KEY = 'test-key'; console.info = () => {};
  const entries = [first.id, second.id].map((id) => ({ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => {
    const { answer_keys, success_checks_by_answer_key, primary_grammar_target, ...rest } = exercise(id, position);
    return { position, exercise: { ...rest, sentence_pl: id === second.id ? '' : rest.sentence_pl, answer: { fragments: [{ gap_id: 'word', word: answer_keys.main.fragments.word }], observations: success_checks_by_answer_key.main }, primary_grammar_target: { ...primary_grammar_target, aspect_id: null, case_id: null } } };
  }) }));
  globalThis.fetch = (async () => ({ ok: true, json: async () => ({ status: 'completed', output_text: JSON.stringify({ results: [entries[0], entries[0], entries[1]] }) }) })) as typeof fetch;
  try {
    const generator = new ExerciseGenerator(validInput as never, new PrismaGenerationContext(prisma as never), new ExerciseContentValidator());
    const store = new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator());
    const worker = new BackgroundExerciseWorker(store, generator, validInput);
    await worker.runCycle();
    assert.equal(await prisma.clozeExercise.count({ where: { lexicalSenseId: first.id } }), 4);
    assert.equal(await prisma.clozeExercise.count({ where: { lexicalSenseId: second.id } }), 0);
    const batch = await prisma.backgroundExerciseBatch.findFirstOrThrow();
    assert.equal(batch.status, 'partial');
    assert.ok(JSON.parse(batch.failuresJson)[second.id]);
    assert.deepEqual(await store.missingSenseIds([], 10), [second.id]);
  } finally { globalThis.fetch = oldFetch; console.info = oldInfo; if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey; }
}));

test('saved OpenAI response id is resumed after interruption without another submission', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'test', definition: 'x' } });
  let submissions = 0;
  const first = { generate: async (_ids: string[], options: any) => { submissions++; await options.onResponseId('resp-test'); throw new Error('test connection failure'); } };
  const worker = new BackgroundExerciseWorker(new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator()), first as never, validInput);
  await worker.runCycle();
  const waiting = await prisma.backgroundExerciseBatch.findFirstOrThrow();
  assert.equal(waiting.responseId, 'resp-test'); assert.equal(waiting.status, 'waiting');
  let resumed = '';
  const second = { generate: async (ids: string[], options: any) => { resumed = options.responseId; return { results: ids.map((id) => ({ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(id, position) })) })) }; } };
  await new BackgroundExerciseWorker(new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator()), second as never, validInput).runCycle();
  assert.equal(resumed, 'resp-test'); assert.equal(submissions, 1);
  assert.equal(await prisma.clozeExercise.count({ where: { lexicalSenseId: sense.id } }), 4);
}));

test('unrecoverable response is replaced, while normal failure waits until next cycle', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'test', definition: 'x' } });
  await prisma.backgroundExerciseBatch.create({ data: { lexicalSenseIdsJson: JSON.stringify([sense.id]), responseId: 'missing', total: 1 } });
  let calls = 0;
  const generator = { generate: async (ids: string[], options: any) => {
    calls++;
    if (options.responseId) throw new BackgroundResponseUnavailable('gone');
    if (calls === 2) throw new Error('offline');
    return { results: ids.map((id) => ({ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(id, position) })) })) };
  } };
  const worker = new BackgroundExerciseWorker(new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator()), generator as never, validInput);
  await worker.runCycle();
  assert.equal(calls, 2); assert.equal(await prisma.clozeExercise.count(), 0);
  await worker.runCycle();
  assert.equal(calls, 3); assert.equal(await prisma.clozeExercise.count(), 4);
}));

test('an interrupted request without a response id is replaced at startup', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'test', definition: 'x' } });
  const interrupted = await prisma.backgroundExerciseBatch.create({ data: { lexicalSenseIdsJson: JSON.stringify([sense.id]), total: 1 } });
  const generator = { generate: async (ids: string[]) => ({ results: ids.map((id) => ({ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(id, position) })) })) }) };
  await new BackgroundExerciseWorker(new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator()), generator as never, validInput).runCycle();
  assert.equal((await prisma.backgroundExerciseBatch.findUniqueOrThrow({ where: { id: interrupted.id } })).status, 'failed');
  assert.equal(await prisma.clozeExercise.count({ where: { lexicalSenseId: sense.id } }), 4);
}));

test('another completed job cannot cause duplicate exercises', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'test', definition: 'x' } });
  let release!: () => void, entered!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const started = new Promise<void>((resolve) => { entered = resolve; });
  const generator = { generate: async (ids: string[]) => { entered(); await gate; return { results: ids.map((id) => ({ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(id, position) })) })) }; } };
  const worker = new BackgroundExerciseWorker(new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator()), generator as never, validInput);
  const running = worker.runCycle(); await started;
  await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  release(); await running;
  assert.equal(await prisma.clozeExercise.count({ where: { lexicalSenseId: sense.id } }), 1);
}));

test('background worker starts immediately and schedules a 30-minute cycle', async () => {
  const oldInterval = globalThis.setInterval, oldClear = globalThis.clearInterval, oldDisabled = process.env.FILIPPO_DISABLE_BACKGROUND_GENERATION;
  let delay = 0, cleared = false, cycles = 0;
  const timer = {} as NodeJS.Timeout;
  try {
    delete process.env.FILIPPO_DISABLE_BACKGROUND_GENERATION;
    (globalThis as any).setInterval = (_fn: unknown, ms: number) => { delay = ms; return timer; };
    (globalThis as any).clearInterval = (value: unknown) => { cleared = value === timer; };
    const worker = new BackgroundExerciseWorker({} as never, {} as never, validInput);
    worker.runCycle = async () => { cycles++; };
    worker.onModuleInit();
    assert.equal(cycles, 1);
    assert.equal(delay, 30 * 60 * 1000);
    worker.onModuleDestroy();
    assert.equal(cleared, true);
  } finally {
    globalThis.setInterval = oldInterval; globalThis.clearInterval = oldClear;
    if (oldDisabled === undefined) delete process.env.FILIPPO_DISABLE_BACKGROUND_GENERATION; else process.env.FILIPPO_DISABLE_BACKGROUND_GENERATION = oldDisabled;
  }
});

test('learning chooses an already prepared meaning ahead of one waiting for generation', async () => database(async (prisma) => {
  const first = await prisma.lexicalSense.create({ data: { lexicalItem: 'unready', definition: 'x' } });
  const second = await prisma.lexicalSense.create({ data: { lexicalItem: 'ready', definition: 'x' } });
  await prisma.clozeExercise.create({ data: { lexicalSenseId: second.id, position: 1, contentJson: JSON.stringify(exercise(second.id, 1)) } });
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
  assert.equal((await service.get(assignment.id)).status, 'ready');
}));

test('learning only offers a meaning after background generation produces a valid exercise', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'test', definition: 'x' } });
  const { service, study } = services(prisma, {});
  const dangling = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'preparing' } });
  assert.equal((await study.clozeOverview()).newCount, 0);
  assert.equal(await service.active(), null);
  assert.equal((await service.get(dangling.id)).finished, true);
  await assert.rejects(() => service.create('new'));
  assert.equal(await prisma.exerciseGenerationJob.count(), 0);
  const generator = { generate: async (ids: string[]) => ({ results: ids.map((id) => ({ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(id, position) })) })) }) };
  await new BackgroundExerciseWorker(new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator()), generator as never, validInput).runCycle();
  assert.equal((await study.clozeOverview()).newCount, 1);
  const ready = await service.create('new');
  assert.equal(ready.status, 'ready');
  assert.equal(ready.current?.exercise.lexical_sense_id, sense.id);
  assert.equal(await prisma.exerciseGenerationJob.count(), 0);
}));

test('a previously failed assignment becomes ready automatically when background generation succeeds', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'test', definition: 'x' } });
  const old = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new', status: 'failed', generationJob: { create: { lexicalSenseIdsJson: JSON.stringify([sense.id]), status: 'failed', failuresJson: JSON.stringify({ [sense.id]: 'old error' }) } } } });
  const generator = { generate: async (ids: string[]) => ({ results: ids.map((id) => ({ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(id, position) })) })) }) };
  await new BackgroundExerciseWorker(new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator()), generator as never, validInput).runCycle();
  const { service } = services(prisma, {});
  const ready = await service.get(old.id);
  assert.equal(ready.status, 'ready');
  assert.deepEqual(ready.failures, {});
  assert.equal(ready.current?.exercise.lexical_sense_id, sense.id);
  assert.equal((await prisma.exerciseGenerationJob.findUniqueOrThrow({ where: { assignmentId: old.id } })).status, 'failed');
}));

test('background errors are retained in administration and exposed for notification', async () => database(async (prisma) => {
  await prisma.lexicalSense.create({ data: { lexicalItem: 'test', definition: 'x' } });
  const generator = { generate: async () => { throw new Error('test failure'); } };
  await new BackgroundExerciseWorker(new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator()), generator as never, validInput).runCycle();
  const { service } = services(prisma, {});
  const history = await service.generationJobs() as any[];
  const notices = await service.backgroundErrors();
  assert.equal(history.length, 1);
  assert.equal(history[0].status, 'failed');
  assert.equal(history[0].generation.total, 1);
  assert.match(JSON.stringify(history[0].failures), /test failure/);
  assert.equal(notices.length, 1);
}));

test('background module accepts a substituted batch store and generator', async () => {
  const saved: string[][] = [];
  let first = true;
  const store = {
    unfinished: async () => [], pendingSenseIds: async () => [],
    missingSenseIds: async () => { if (!first) return []; first = false; return ['sense-1']; },
    create: async (ids: string[]) => ({ id: 'batch', lexicalSenseIdsJson: JSON.stringify(ids), responseId: null }),
    rememberResponse: async () => {}, responseId: async () => null, fail: async () => {},
    save: async (_id: string, ids: string[]) => { saved.push(ids); return false; },
  };
  const generator = { generate: async () => ({ results: [] }) };
  await new BackgroundExerciseWorker(store, generator, validInput).runCycle();
  assert.deepEqual(saved, [['sense-1']]);
});

test('assembled application starts background generation with replaceable generator', async () => database(async (prisma) => {
  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = await import('../src/app.module');
  const { EXERCISE_GENERATOR } = await import('../src/exercise-generation/exercise-generator.port');
  const { EXERCISE_INPUT } = await import('../src/exercise-generation-input/exercise-input.port');
  const oldDisabled = process.env.FILIPPO_DISABLE_BACKGROUND_GENERATION;
  delete process.env.FILIPPO_DISABLE_BACKGROUND_GENERATION;
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'startup-test', definition: 'x' } });
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  try {
    app.get<{ prepare: typeof validInput.prepare }>(EXERCISE_INPUT).prepare = validInput.prepare;
    const generator = app.get<{ generate: (ids: string[]) => Promise<any> }>(EXERCISE_GENERATOR);
    generator.generate = async (ids) => ({ results: ids.map((id) => ({ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(id, position) })) })) });
    await app.init();
    for (let attempt = 0; attempt < 100 && await prisma.clozeExercise.count({ where: { lexicalSenseId: sense.id } }) < 4; attempt++) await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(await prisma.clozeExercise.count({ where: { lexicalSenseId: sense.id } }), 4);
  } finally {
    await app.close();
    if (oldDisabled === undefined) delete process.env.FILIPPO_DISABLE_BACKGROUND_GENERATION; else process.env.FILIPPO_DISABLE_BACKGROUND_GENERATION = oldDisabled;
  }
}));


test('invalid meaning does not block generation for other meanings in the batch', async () => database(async (prisma) => {
  const bad = await prisma.lexicalSense.create({ data: { lexicalItem: 'bad', definition: 'x' } });
  const good = await prisma.lexicalSense.create({ data: { lexicalItem: 'good', definition: 'x' } });
  const input = { prepare: async (ids: unknown) => { if ((ids as string[]).includes(bad.id)) throw new Error('incomplete meaning'); return { lexical_senses: [] }; } };
  const generator = { generate: async (ids: string[]) => ({ results: ids.map((id) => ({ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(id, position) })) })) }) };
  await new BackgroundExerciseWorker(new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator()), generator as never, input).runCycle();
  assert.equal(await prisma.clozeExercise.count({ where: { lexicalSenseId: good.id } }), 4);
  assert.equal(await prisma.clozeExercise.count({ where: { lexicalSenseId: bad.id } }), 0);
  assert.equal(await prisma.backgroundExerciseBatch.count({ where: { status: 'failed' } }), 1);
}));

test('partial sets are not automatically regenerated in later cycles', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'partial', definition: 'x' } });
  let calls = 0;
  const generator = { generate: async (ids: string[]) => {
    calls++;
    return { results: ids.map((id) => ({ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => position < 3 ? { position, exercise: exercise(id, position) } : { position, failure: { attempts: 1, reason: 'no candidate' } }) })) };
  } };
  const worker = new BackgroundExerciseWorker(new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator()), generator as never, validInput);
  await worker.runCycle();
  assert.equal((await prisma.backgroundExerciseBatch.findFirstOrThrow()).status, 'partial');
  assert.equal(await prisma.clozeExercise.count({ where: { lexicalSenseId: sense.id } }), 2);
  await worker.runCycle();
  assert.equal(calls, 1);
  assert.equal(await prisma.clozeExercise.count({ where: { lexicalSenseId: sense.id } }), 2);
}));

test('completed batch with an invalid slot is shown as partial, including historical records', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'implicare', definition: 'coinvolgere' } });
  const generator = { generate: async (ids: string[]) => ({ results: ids.map((id) => ({ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => position === 4 ? { position, failure: { attempts: 1, reason: 'błąd walidacji' } } : { position, exercise: exercise(id, position) }) })) }) };
  await new BackgroundExerciseWorker(new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator()), generator as never, validInput).runCycle();
  const batch = await prisma.backgroundExerciseBatch.findFirstOrThrow();
  assert.equal(batch.status, 'partial');
  assert.equal(await prisma.clozeExercise.count({ where: { lexicalSenseId: sense.id } }), 3);
  const { service } = services(prisma, {});
  assert.equal((await service.generationJobs() as any[])[0].status, 'partial');
  await prisma.backgroundExerciseBatch.update({ where: { id: batch.id }, data: { status: 'failed' } });
  assert.equal((await service.generationJobs() as any[])[0].status, 'partial');
  assert.equal((await prisma.backgroundExerciseBatch.findUniqueOrThrow({ where: { id: batch.id } })).status, 'failed', 'history is not rewritten');
  await prisma.backgroundExerciseBatch.update({ where: { id: batch.id }, data: { processed: 0, failuresJson: JSON.stringify({ [sense.id]: 'błąd połączenia' }) } });
  assert.equal((await service.generationJobs() as any[])[0].status, 'failed');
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

test('background generation replenishes an exhausted pool but leaves available exercises alone', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'gatto', definition: 'kot' } });
  const existing = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  const store = new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator());
  assert.deepEqual(await store.missingSenseIds([], 10), []);
  await prisma.clozeExerciseUsage.create({ data: { exerciseId: existing.id } });
  assert.deepEqual(await store.missingSenseIds([], 10), [sense.id]);
  const generator = { generate: async (ids: string[]) => ({ results: ids.map((id) => ({ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(id, position) })) })) }) };
  await new BackgroundExerciseWorker(store, generator as never, validInput).runCycle();
  assert.equal(await prisma.clozeExercise.count({ where: { lexicalSenseId: sense.id, batch: 2 } }), 4);
  assert.deepEqual(await store.missingSenseIds([], 10), []);
}));

test('stale validation results do not trigger duplicate generation before revalidation', async () => database(async (prisma) => {
  const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'gatto', definition: 'kot' } });
  const old = await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: JSON.stringify(exercise(sense.id, 1)) } });
  await prisma.clozeExercise.update({ where: { id: old.id }, data: { validationRevision: -1 } });
  const store = new PrismaBackgroundBatchStore(prisma as never, new ExerciseContentValidator());
  assert.deepEqual(await store.missingSenseIds([], 10), []);
}));
