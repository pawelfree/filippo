import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ClozeController } from '../src/cloze/cloze.controller';
import { CLOZE_ASSIGNMENT } from '../src/cloze/cloze-assignment.port';
import { StudyController } from '../src/study/study.controller';
import { STUDY_QUEUE } from '../src/study/study-queue.port';
import { StudyStatisticsService } from '../src/study/study-statistics.service';
import { StudySimulationService } from '../src/study/study-simulation.service';
import { SIMULATION_ENGINE, STATISTICS_ENGINE } from '../src/study/progress-analytics.port';
import { ProfileTaxonomyContext } from '../src/profile/profile-taxonomy-context';
import { GRAMMAR_PROFILE } from '../src/profile/profile.port';
import { GRAMMAR_TAXONOMY } from '../src/taxonomy/taxonomy.port';
import { GENERATION_CONTEXT, type GenerationContextPort } from '../src/exercise-generation/generation-context.port';
import { ExerciseGenerationWorker } from '../src/exercise-generation/exercise-generation.worker';
import { MeaningGenerationWorker } from '../src/meaning-generation/meaning-generation.worker';
import { prismaTransaction, prismaUnitOfWork } from '../src/transactions/prisma-unit-of-work';
import { EXERCISE_JOB_STORE } from '../src/exercise-generation/exercise-job-store.port';
import { EXERCISE_JOB_RUNNER } from '../src/exercise-generation/exercise-job-runner.port';
import { EXERCISE_CATALOG } from '../src/exercise-catalog/exercise-catalog.port';
import { EXERCISE_GENERATOR } from '../src/exercise-generation/exercise-generator.port';
import { EXERCISE_VALIDATOR } from '../src/exercise-catalog/exercise-validator.port';
import { MEANING_JOB_STORE } from '../src/meaning-generation/meaning-job-store.port';
import { MEANING_GENERATOR } from '../src/meaning-generation/meaning-generator.port';
import { ExerciseGenerationInputService } from '../src/exercise-generation-input/exercise-generation-input.service';
import { EXERCISE_INPUT, type ExerciseInputPort } from '../src/exercise-generation-input/exercise-input.port';
import { MEANING_CATALOG } from '../src/meaning-catalog/meaning-catalog.port';
import { StudyService } from '../src/study/study.service';
import { STUDY_AVAILABILITY } from '../src/study/study-availability.port';
import { PrismaService } from '../src/database/prisma.service';
import { REVIEW_SCHEDULER } from '../src/review-scheduler/review-scheduler.port';
import { CLOZE_RESET } from '../src/cloze/cloze-reset.port';
import { PROGRESS_READ_MODEL } from '../src/progress/progress-read-model.port';
import { FsrsStatisticsAdapter } from '../src/fsrs/fsrs-statistics.adapter';
import { FsrsService } from '../src/fsrs/fsrs.service';
import { OpenAiMeaningGenerator } from '../src/meaning-generation/openai-meaning-generator';
import { MEANING_RESULT_LOG } from '../src/meaning-generation/meaning-result-log.port';

@Module({ controllers: [ClozeController, StudyController], providers: [
  { provide: CLOZE_ASSIGNMENT, useValue: { create: async (mode: string) => ({ mode, source: 'alternate' }) } },
  { provide: STUDY_QUEUE, useValue: { next: async () => ({ source: 'alternate' }) } },
  StudyStatisticsService, StudySimulationService,
  { provide: STATISTICS_ENGINE, useValue: { overview: async () => ({ source: 'alternate' }), memory: async () => ({ count: 7 }) } },
  { provide: SIMULATION_ENGINE, useValue: { simulate: async () => ({ source: 'alternate' }) } },
] })
class AlternateModules {}

test('controllers and progress use alternative session and analytics implementations', async () => {
  const app = await NestFactory.createApplicationContext(AlternateModules, { logger: false });
  try {
    assert.deepEqual(await app.get(ClozeController).create({ mode: 'new' }), { mode: 'new', source: 'alternate' });
    assert.deepEqual(await app.get(StudyController).next(), { source: 'alternate' });
    assert.deepEqual(await app.get(StudyStatisticsService).memory(), { count: 7 });
    assert.deepEqual(await app.get(StudySimulationService).simulate({}), { source: 'alternate' });
  } finally { await app.close(); }
});

const alternateProfile = { taxonomy: { sha256: 'hash' }, competencies: [] };
const alternateTaxonomy = { variants: [{ id: 'alternate' }] };
@Module({ providers: [
  { provide: GRAMMAR_PROFILE, useValue: { getProfile: async () => alternateProfile, baseline: () => alternateProfile } },
  { provide: GRAMMAR_TAXONOMY, useValue: { getAll: () => alternateTaxonomy, contentHash: () => 'hash' } },
  { provide: GENERATION_CONTEXT, useFactory: (profile: any, taxonomy: any) => new ProfileTaxonomyContext(profile, taxonomy), inject: [GRAMMAR_PROFILE, GRAMMAR_TAXONOMY] },
] })
class AlternateProfileAndTaxonomy {}

test('generation context obtains profile and taxonomy through substituted Nest providers', async () => {
  const app = await NestFactory.createApplicationContext(AlternateProfileAndTaxonomy, { logger: false });
  try { assert.deepEqual(await app.get<GenerationContextPort>(GENERATION_CONTEXT).get(), { taxonomy: alternateTaxonomy, taxonomyHash: 'hash', profile: alternateProfile }); }
  finally { await app.close(); }
});

test('meaning worker uses a substituted job store and reports a generator failure', async () => {
  const failures: string[] = [];
  const jobs = { claimNext: async () => ({ id: 'j1', items: ['tregua'] }), fail: async (_id: string, reason: string) => { failures.push(reason); } };
  const generator = { generate: async () => { throw new Error('test failure'); } };
  const worker = new MeaningGenerationWorker(jobs as never, generator as never);
  await (worker as unknown as { runNextJob(): Promise<void> }).runNextJob();
  assert.deepEqual(failures, ['test failure']);
});

test('exercise worker uses substituted job store and generator without a database', async () => {
  const finalized: string[] = [];
  const jobs = {
    claimNext: async () => ({ id: 'j1', assignmentId: 'a1', lexicalSenseId: 's1', kind: 'new', createdAt: new Date() }),
    complete: async (id: string, apply: (unit: object) => Promise<unknown>) => { await apply({}); finalized.push(id); return true; },
  };
  const catalog = { findBySenses: async () => [], usedForSenses: async () => [], save: async () => ({ id: 'e1' }) };
  const generator = { generate: async () => ({ results: [{ lexical_sense_id: 's1', slots: [{ position: 1, exercise: {} }] }] }) };
  const worker = new ExerciseGenerationWorker(jobs as never, catalog as never, generator as never, { valid: () => true } as never);
  await worker.runNext();
  assert.deepEqual(finalized, ['j1']);
});

test('a transaction adapter preserves identity and rejects an incompatible unit of work', () => {
  const tx = {} as never;
  const unit = prismaUnitOfWork(tx);
  assert.equal(prismaUnitOfWork(tx), unit);
  assert.equal(prismaTransaction(unit), tx);
  assert.throws(() => prismaTransaction({} as never), /Nieobsługiwany kontekst transakcji/);
});

test('exercise validation follows the substituted taxonomy and profile', async () => {
  const { ExerciseContentValidator } = await import('../src/exercise-catalog/exercise-content');
  const id = 'CAT-01-CON-02-VAR-002';
  const exercise = {
    exercise_id: 'sense-1', task_type: 'fill_blank', lexical_sense_id: 'sense',
    prompt: [{ text: 'La ' }, { gap_id: 'word' }, { text: ' è breve.' }], sentence_pl: 'Przerwa jest krótka.',
    hints: [], intent: 'practice', difficulty: 'easy', gaps: ['word'],
    answer_keys: { main: { fragments: { word: 'tregua' } } },
    success_checks_by_answer_key: { main: [{ taxonomy_node_id: id, evidence_class: 'direct' }] },
    primary_grammar_target: { taxonomy_node_id: id },
  };
  const accepted = new ExerciseContentValidator({ variants: [{ id }] }, { competencies: [{ taxonomy_node_id: id }] });
  const rejected = new ExerciseContentValidator({ variants: [] }, { competencies: [{ taxonomy_node_id: id }] });
  assert.equal(accepted.valid(exercise as never, 'sense', 1), true);
  assert.equal(rejected.valid(exercise as never, 'sense', 1), false);
});

test('FSRS statistics engine accepts a substituted reporting snapshot', async () => {
  const { FsrsStatisticsAdapter } = await import('../src/fsrs/fsrs-statistics.adapter');
  const snapshot = {
    overview: async () => ({ total: 3, states: [], reviews: [], reinforcements: [] }),
    memory: async () => ({ states: [], configurations: [] }),
  };
  const engine = new FsrsStatisticsAdapter(snapshot as never, {} as never);
  assert.equal((await engine.overview('7d', new Date('2026-12-09T12:00:00Z'))).summary.total, 3);
  assert.equal((await engine.memory()).count, 0);
});

let runExercise = false;
let runMeaning = false;
const exerciseCompletions: string[] = [];
const validatorCalls: string[] = [];
const meaningFailures: string[] = [];
@Module({ providers: [
  ExerciseGenerationWorker, MeaningGenerationWorker,
  { provide: EXERCISE_JOB_RUNNER, useExisting: ExerciseGenerationWorker },
  { provide: EXERCISE_JOB_STORE, useValue: {
    restart: async () => {},
    claimNext: async () => { if (!runExercise) return null; runExercise = false; return { id: 'alternate-exercise', assignmentId: 'a1', lexicalSenseId: 's1', kind: 'new', createdAt: new Date() }; },
    complete: async (id: string, apply: (unit: object) => Promise<unknown>) => { await apply({}); exerciseCompletions.push(id); return true; },
  } },
  { provide: EXERCISE_CATALOG, useValue: { findBySenses: async () => [{ id: 'old', lexicalSenseId: 's1', batch: 1, position: 1, contentJson: '{"exercise_id":"old"}' }], usedForSenses: async () => [], save: async () => ({ id: 'e1' }) } },
  { provide: EXERCISE_GENERATOR, useValue: { generate: async () => ({ results: [{ lexical_sense_id: 's1', slots: [{ position: 1, exercise: { exercise_id: 'new' } }] }] }) } },
  { provide: EXERCISE_VALIDATOR, useValue: { valid: (exercise: { exercise_id?: string }, id: string) => { validatorCalls.push(id); return !!exercise.exercise_id; } } },
  { provide: MEANING_JOB_STORE, useValue: {
    restart: async () => {},
    claimNext: async () => { if (!runMeaning) return null; runMeaning = false; return { id: 'alternate-meaning', items: ['tregua'] }; },
    fail: async (_id: string, reason: string) => { meaningFailures.push(reason); },
  } },
  { provide: MEANING_GENERATOR, useValue: { generate: async () => { throw new Error('alternate failure'); } } },
] })
class AlternateWorkers {}

test('Nest workers use substituted stores and propagate generator failure', async () => {
  const app = await NestFactory.createApplicationContext(AlternateWorkers, { logger: false });
  try {
    runExercise = true;
    await app.get<{ runNext(): Promise<void> }>(EXERCISE_JOB_RUNNER).runNext();
    runMeaning = true;
    await (app.get(MeaningGenerationWorker) as unknown as { runNextJob(): Promise<void> }).runNextJob();
    assert.deepEqual(exerciseCompletions, ['alternate-exercise']);
    assert.deepEqual(validatorCalls, ['s1']);
    assert.deepEqual(meaningFailures, ['alternate failure']);
  } finally { await app.close(); }
});

const resetCalls: string[] = [];
const contexts: unknown[] = [];
@Module({ providers: [
  StudyService, ExerciseGenerationInputService, FsrsStatisticsAdapter,
  { provide: STUDY_AVAILABILITY, useValue: {} },
  { provide: EXERCISE_VALIDATOR, useValue: { valid: () => true } },
  { provide: EXERCISE_INPUT, useExisting: ExerciseGenerationInputService },
  { provide: PrismaService, useValue: {
    $transaction: async (run: (tx: object) => Promise<unknown>) => run({ studyAttempt: { deleteMany: async () => { resetCalls.push('attempts'); } } }),
    studyAttempt: { findMany: async () => [] },
  } },
  { provide: REVIEW_SCHEDULER, useValue: {
    prepare: async () => {}, reset: async (unit: unknown) => { contexts.push(unit); resetCalls.push('scheduler'); },
    due: async () => [], futureDue: async () => null, allScheduled: async () => [], revision: async () => 1, assertComplete: async () => {},
  } },
  { provide: CLOZE_RESET, useValue: { clear: async (unit: unknown) => { contexts.push(unit); resetCalls.push('sessions'); } } },
  { provide: EXERCISE_CATALOG, useValue: { resetUsage: async (unit: unknown) => { contexts.push(unit); resetCalls.push('usage'); return 0; } } },
  { provide: MEANING_CATALOG, useValue: {
    count: async () => 1, nextNewMeaning: async () => null,
    studyMeanings: async () => [{ id: 'm1', language: 'it', lexicalItem: 'tregua', definition: 'pausa', detailsJson: JSON.stringify({ part_of_speech: 'noun', definition_pl: 'przerwa', usage: { register: 'neutral', patterns_it: [], collocations_it: [], constraints_pl: [] } }) }],
  } },
  { provide: PROGRESS_READ_MODEL, useValue: { memory: async () => ({ states: [], configurations: [] }) } },
  { provide: FsrsService, useValue: {} },
] })
class AlternateInfrastructure {}

test('Nest consumers use substituted catalog, reset participants and progress snapshot', async () => {
  const app = await NestFactory.createApplicationContext(AlternateInfrastructure, { logger: false });
  try {
    const input = await app.get<ExerciseInputPort>(EXERCISE_INPUT).prepare(['m1']);
    assert.equal(input.lexical_senses[0].lexical_item_it, 'tregua');
    await app.get(StudyService).reset();
    assert.deepEqual(resetCalls, ['sessions', 'usage', 'attempts', 'scheduler']);
    assert.equal(contexts.length, 3);
    assert.equal(contexts[0], contexts[1]);
    assert.equal(contexts[1], contexts[2]);
    assert.equal((await app.get(FsrsStatisticsAdapter).memory()).count, 0);
  } finally { await app.close(); }
});
const resultLog: string[] = [];
@Module({ providers: [
  { provide: MEANING_CATALOG, useValue: { existingFor: async () => [] } },
  { provide: MEANING_RESULT_LOG, useValue: { record: async () => { resultLog.push('record'); return 'r1'; }, mark: async (_id: string, outcome: string) => { resultLog.push(outcome); } } },
  { provide: MEANING_GENERATOR, useFactory: (catalog: any, log: any) => new OpenAiMeaningGenerator(catalog, log), inject: [MEANING_CATALOG, MEANING_RESULT_LOG] },
] })
class AlternateMeaningLog {}

test('meaning generator uses a substituted result log through Nest', async () => {
  const previousKey = process.env.OPENAI_API_KEY;
  const previousFetch = globalThis.fetch;
  const previousInfo = console.info;
  process.env.OPENAI_API_KEY = 'test-key';
  console.info = () => {};
  globalThis.fetch = async () => new Response(JSON.stringify({
    id: 'resp-test', status: 'completed', output: [{ type: 'web_search_call', status: 'completed' }],
    output_text: JSON.stringify({ lexical_senses: [{
      schema_version: '3.0.0', lexical_item_it: 'ponte', language: 'it', part_of_speech: 'noun',
      definition_it: 'struttura per attraversare', definition_pl: 'most', glosses_pl: ['most'],
      usage: { register: 'neutral', patterns_it: [], collocations_it: [], constraints_pl: [] },
      examples: [{ sentence_it: 'Attraverso il ponte.', translation_pl: 'Przechodzę przez most.', origin: 'authored' }],
      evidence: { e1: { source_type: 'dictionary', locator: 'https://example.org/dizionario', supports: ['meaning'] } },
    }], deferred: [], coverage: [{ lexical_item_it: 'ponte', part_of_speech: 'noun', selection_basis: 'general_use', notes_pl: 'Sprawdzono użycie.' }] }),
  }), { status: 200, headers: { 'content-type': 'application/json' } });
  const app = await NestFactory.createApplicationContext(AlternateMeaningLog, { logger: false });
  try {
    assert.equal((await app.get<OpenAiMeaningGenerator>(MEANING_GENERATOR).generate(['ponte'])).lexical_senses.length, 1);
    assert.deepEqual(resultLog, ['record', 'accepted_with_warnings']);
  } finally {
    await app.close();
    globalThis.fetch = previousFetch;
    console.info = previousInfo;
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey;
  }
});
