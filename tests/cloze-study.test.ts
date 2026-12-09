import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { Rating } from 'ts-fsrs';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { PrismaService } from '../src/database/prisma.service';
import { REVIEW_SCHEDULER } from '../src/review-scheduler/review-scheduler.port';
import { GRAMMAR_OBSERVATIONS } from '../src/profile/grammar-profile.port';
import { STUDY_SELECTION } from '../src/study/study-selection.port';
import { EXERCISE_CATALOG } from '../src/exercise-catalog/exercise-catalog.port';
import { EXERCISE_VALIDATOR } from '../src/exercise-catalog/exercise-validator.port';
import { MEANING_CATALOG } from '../src/meaning-catalog/meaning-catalog.port';
import { ClozeService } from '../src/cloze/cloze.service';
import { PrismaGenerationContext } from './helpers/prisma-generation-context';
import { ExerciseGenerator } from '../src/exercise-generation/openai-exercise-generator';
import { FsrsReviewScheduler } from '../src/review-scheduler/fsrs-review-scheduler';
import { PrismaExerciseJobStore } from '../src/cloze/prisma-exercise-job-store';
import { ExerciseGenerationWorker } from '../src/exercise-generation/exercise-generation.worker';
import { PrismaMeaningCatalog } from '../src/meaning-catalog/prisma-meaning-catalog';
import { ANSWER_EVALUATOR } from '../src/answer-evaluation/answer-evaluator.port';
import { DefaultAnswerEvaluator } from '../src/answer-evaluation/default-answer-evaluator';
import { ExerciseContentValidator } from '../src/exercise-catalog/exercise-content';
import { PrismaExerciseCatalog } from '../src/exercise-catalog/prisma-exercise-catalog';
import { GrammarObservationsAdapter } from '../src/profile/grammar-observations.adapter';
import { projectTaxonomyForGeneration } from '../src/exercise-generation/taxonomy-generation-input';
import { FsrsService } from '../src/fsrs/fsrs.service';
import { makeFsrsService } from './helpers/fsrs-service';
import { makeStudyService } from './helpers/study-service';
import { readGrammarProfile } from '../src/profile/grammar-observations';
import type { CompetenceProfile } from '../src/profile/profile.types';

function makeClozeService(prisma: any, input: any, fsrs: any, study?: any) {
  const generator = new ExerciseGenerator(input, new PrismaGenerationContext(prisma), new ExerciseContentValidator());
  const catalog = new PrismaExerciseCatalog(prisma);
  const worker = new ExerciseGenerationWorker(new PrismaExerciseJobStore(prisma), catalog, generator, new ExerciseContentValidator());
  const service = new ClozeService(prisma, new FsrsReviewScheduler(prisma, fsrs), study, new GrammarObservationsAdapter(), catalog, new PrismaMeaningCatalog(prisma), new ExerciseContentValidator(), new DefaultAnswerEvaluator());
  return { service, worker };
}

function exercise(id: string, position: number) {
  return {
    exercise_id: `${id}-${position}`, task_type: 'fill_blank', lexical_sense_id: id,
    prompt: [{ text: 'La ' }, { gap_id: 'word' }, { text: ' è breve.' }],
    sentence_pl: 'Chwila wytchnienia jest krótka.', hints: [], intent: 'practice', difficulty: 'easy',
    gaps: ['word'], answer_keys: { main: { fragments: { word: 'tregua' } } },
    success_checks_by_answer_key: { main: [{ taxonomy_node_id: 'CAT-01-CON-02-VAR-002', evidence_class: 'direct' }] },
    primary_grammar_target: { taxonomy_node_id: 'CAT-01-CON-02-VAR-002' },
  };
}

function wireBatch(batch: any) {
  return { results: batch.results.map((result: any) => ({ ...result, slots: result.slots.map((slot: any) => {
    if (!slot.exercise) return slot;
    const { answer_keys, success_checks_by_answer_key, primary_grammar_target, ...rest } = slot.exercise;
    const keys = Object.keys(answer_keys);
    const fragments = keys.flatMap((key) => Object.entries(answer_keys[key].fragments).map(([gap_id, word]) => ({ gap_id, word })));
    return { position: slot.position, exercise: { ...rest, answer: { fragments, observations: success_checks_by_answer_key[keys[0]] }, primary_grammar_target: { taxonomy_node_id: primary_grammar_target.taxonomy_node_id, aspect_id: primary_grammar_target.aspect_id ?? null, case_id: primary_grammar_target.case_id ?? null } } };
  }) })) };
}

test('generation taxonomy includes every grammar target without editorial metadata', () => {
  const source = JSON.parse(readFileSync(join(process.cwd(), '.ai/docs/grammar_taxonomy/taxonomy.json'), 'utf8'));
  const projected = projectTaxonomyForGeneration(source, 'test-hash');
  assert.deepEqual(projected.categories.map((item) => item.id), source.categories.map((item: any) => item.id));
  assert.deepEqual(projected.constructions.map((item) => item.id), source.constructions.map((item: any) => item.id));
  assert.deepEqual(projected.variants.map((item) => item.id), source.variants.map((item: any) => item.id));
  assert.deepEqual(projected.relations, source.relations);
  assert.equal(projected.variants.length, 348);
  assert.ok(projected.variants.some((item) => item.cefr.reference_level === 'C1'));
  assert.ok(projected.variants.some((item) => item.operational_profile?.rule_cases?.length));
  assert.ok(projected.variants.some((item) => item.operational_profile?.normative_cases?.length));
  assert.equal('metadata' in projected, false);
  assert.equal('slug' in projected.variants[0], false);
  assert.equal('description' in projected.variants[0].cefr, false);
  assert.equal('mapping_status' in projected.variants[0].cefr, false);
});

test('migration keeps old AI jobs while excluding ready sessions that only reused exercises', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'filippo-cloze-job-backfill-'));
  const database = join(directory, 'test.db');
  try {
    const root = join(process.cwd(), 'prisma', 'migrations');
    const migrations = (await readdir(root, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
    const newest = '20261103200000_cloze_generation_jobs';
    for (const migration of migrations.filter((name) => name < newest)) {
      const applied = spawnSync('sqlite3', ['-bail', database], { input: await readFile(join(root, migration, 'migration.sql'), 'utf8'), encoding: 'utf8' });
      assert.equal(applied.status, 0, applied.stderr || applied.stdout);
    }
    const fixture = `
      INSERT INTO "LexicalSense" ("id", "lexicalItem", "definition", "updatedAt") VALUES ('sense', 'tregua', 'pausa', 1000);
      INSERT INTO "LexicalSense" ("id", "lexicalItem", "definition", "updatedAt") VALUES ('sense2', 'pausa', 'interruzione', 1000);
      INSERT INTO "ClozeExercise" ("id", "lexicalSenseId", "position", "contentJson", "createdAt") VALUES ('old', 'sense', 1, '{}', 1000);
      INSERT INTO "ClozeExercise" ("id", "lexicalSenseId", "position", "contentJson", "createdAt") VALUES ('generated', 'sense', 2, '{}', 3000);
      INSERT INTO "ClozeExercise" ("id", "lexicalSenseId", "position", "contentJson", "createdAt") VALUES ('generated2', 'sense2', 1, '{}', 3000);
      INSERT INTO "ClozeSession" ("id", "selectedIdsJson", "exerciseIdsJson", "status", "generationProcessed", "createdAt", "updatedAt") VALUES
        ('reuse', '["sense"]', '{"sense":"old"}', 'ready', 1, 2000, 2000),
        ('ai', '["sense"]', '{"sense":"generated"}', 'ready', 1, 2000, 3000),
        ('mixed', '["sense","sense2"]', '{"sense":"old","sense2":"generated2"}', 'ready', 2, 2000, 3000),
        ('queued', '["sense"]', '{}', 'queued', 0, 2000, 2000);
    `;
    const seeded = spawnSync('sqlite3', [database], { input: fixture, encoding: 'utf8' });
    assert.equal(seeded.status, 0, seeded.stderr || seeded.stdout);
    const applied = spawnSync('sqlite3', ['-bail', database], { input: await readFile(join(root, newest, 'migration.sql'), 'utf8'), encoding: 'utf8' });
    assert.equal(applied.status, 0, applied.stderr || applied.stdout);
    const result = spawnSync('sqlite3', [database, 'SELECT id || ":" || generationRequested FROM ClozeSession ORDER BY id'], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.deepEqual(result.stdout.trim().split('\n'), ['ai:1', 'mixed:1', 'queued:1', 'reuse:0']);
    const countMigration = '20261103210000_cloze_missing_generation_total';
    const counted = spawnSync('sqlite3', ['-bail', database], { input: await readFile(join(root, countMigration, 'migration.sql'), 'utf8'), encoding: 'utf8' });
    assert.equal(counted.status, 0, counted.stderr || counted.stdout);
    const progress = spawnSync('sqlite3', [database, 'SELECT generationTotal || ":" || generationProcessed FROM ClozeSession WHERE id = "mixed"'], { encoding: 'utf8' });
    assert.equal(progress.stdout.trim(), '1:1');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('generation call validates a four-slot batch with Polish sentences', async () => {
  const oldFetch = globalThis.fetch;
  const oldInfo = console.info;
  const oldKey = process.env.OPENAI_API_KEY;
  const id = 'sense-test';
  const batch = { results: [{ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(id, position) })) }] };
  let request: any;
  process.env.OPENAI_API_KEY = 'test-key';
  const logged: unknown[][] = [];
  console.info = (...args: unknown[]) => { logged.push(args); };
  globalThis.fetch = (async (_url, options) => {
    request = JSON.parse(String(options?.body));
    return { ok: true, json: async () => ({ status: 'completed', output_text: JSON.stringify(wireBatch(batch)) }) } as Response;
  }) as typeof fetch;
  try {
    const input = { prepare: async () => ({ lexical_senses: [{ id, lexical_item_it: 'tregua', part_of_speech: 'noun', definition_it: 'pausa', definition_pl: 'wytchnienie', usage: { register: 'neutral', patterns_it: [], collocations_it: [], constraints_pl: [] } }] }) };
    const service = new ExerciseGenerator(input as never, new PrismaGenerationContext({ $queryRaw: async () => [{ eventId: 'grammar-1', taxonomyNodeId: 'CAT-01-CON-02-VAR-002', outcome: 'incorrect', weight: 0.5, mistakeCount: 1, observedAt: '2026-12-09T12:00:00.000Z' }] } as never), new ExerciseContentValidator());
    const result = await service.generate([id]);
    assert.equal(result.results[0].slots.length, 4);
    assert.match(request.instructions, /sentence_pl/);
    assert.equal(request.text.format.type, 'json_schema');
    assert.equal(request.text.format.strict, true);
    assert.equal(request.text.format.schema.additionalProperties, false);
    assert.equal(result.results[0].slots[0].exercise?.answer_keys.main.fragments.word, 'tregua');
    assert.equal(JSON.parse(request.input).lexical_senses[0].id, id);
    assert.equal(JSON.parse(request.input).taxonomy.variants.length, 348);
    assert.equal(JSON.parse(request.input).competence_profile.competencies.length, 348);
    const baseline = JSON.parse(readFileSync(join(process.cwd(), '.ai/docs/competence_profile/profile.json'), 'utf8')) as CompetenceProfile;
    const original = baseline.competencies.find((c) => c.taxonomy_node_id === 'CAT-01-CON-02-VAR-002')!;
    assert.equal(JSON.parse(request.input).competence_profile.competencies.find((c: any) => c.taxonomy_node_id === original.taxonomy_node_id).beta, original.beta + 0.5);
    assert.equal(logged[0][0], '[Cloze generation response]');
    (batch.results[0].slots[0].exercise.primary_grammar_target as any).case_id = 'PP-10},';
    const partial = await service.generate([id]);
    assert.match(partial.results[0].slots[0].failure!.reason, /walidacji/);
    assert.ok(partial.results[0].slots[1].exercise);
    delete (batch.results[0].slots[0].exercise.primary_grammar_target as any).case_id;
    (batch.results[0].slots[0].exercise.answer_keys as Record<string, unknown>).alternative = { fragments: { word: 'pausa' } };
    await assert.rejects(() => service.generate([id]), { status: 502 });
    delete (batch.results[0].slots[0].exercise.answer_keys as Record<string, unknown>).alternative;
    delete batch.results[0].slots[0].exercise.sentence_pl;
    await assert.rejects(() => service.generate([id]), { status: 502 });
  } finally {
    globalThis.fetch = oldFetch;
    console.info = oldInfo;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
  }
});

test('cloze generation retrieves a completed background response before validating exercises', async () => {
  const oldFetch = globalThis.fetch;
  const oldKey = process.env.OPENAI_API_KEY;
  const oldInfo = console.info;
  const oldError = console.error;
  const id = 'sense-background';
  const batch = { results: [{ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(id, position) })) }] };
  const calls: Array<{ url: string; method: string }> = [];
  process.env.OPENAI_API_KEY = 'test-key';
  console.info = () => {};
  console.error = () => {};
  globalThis.fetch = (async (url, options) => {
    calls.push({ url: String(url), method: options?.method || 'GET' });
    if (options?.method === 'POST') {
      assert.equal(JSON.parse(String(options.body)).background, true);
      return { ok: true, status: 200, json: async () => ({ id: 'resp-test', status: 'in_progress' }) } as Response;
    }
    if (calls.length === 2) throw new Error('temporary network failure');
    return { ok: true, status: 200, json: async () => ({ id: 'resp-test', status: 'completed', output_text: JSON.stringify(wireBatch(batch)) }) } as Response;
  }) as typeof fetch;
  try {
    const input = { prepare: async () => ({ lexical_senses: [{ id, lexical_item_it: 'tregua' }] }) };
    const service = new ExerciseGenerator(input as never, new PrismaGenerationContext({ $queryRaw: async () => [] } as never), new ExerciseContentValidator());
    const result = await service.generate([id]);
    assert.equal(result.results[0].slots.length, 4);
    assert.deepEqual(calls.map((call) => call.method), ['POST', 'GET', 'GET']);
    assert.match(calls[1].url, /\/responses\/resp-test$/);
  } finally {
    globalThis.fetch = oldFetch;
    console.info = oldInfo;
    console.error = oldError;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
  }
});

test('cloze generation distinguishes rejected API keys, exhausted quota and transport failures', async () => {
  const oldFetch = globalThis.fetch;
  const oldKey = process.env.OPENAI_API_KEY;
  const oldError = console.error;
  const logs: unknown[][] = [];
  const id = 'sense-test';
  const input = { prepare: async () => ({ lexical_senses: [{ id, lexical_item_it: 'pagnotta' }] }) };
  const service = new ExerciseGenerator(input as never, new PrismaGenerationContext({ $queryRaw: async () => [] } as never), new ExerciseContentValidator());
  const generate = () => service.generate([id]);
  process.env.OPENAI_API_KEY = 'test-key';
  console.error = (...args: unknown[]) => { logs.push(args); };
  try {
    globalThis.fetch = (async () => ({ ok: false, status: 401, json: async () => ({ error: { code: 'invalid_api_key', message: 'sensitive-key-fragment' } }) })) as typeof fetch;
    await assert.rejects(generate, /OpenAI odrzuciło klucz API/);
    assert.doesNotMatch(JSON.stringify(logs), /sensitive-key-fragment/);
    globalThis.fetch = (async () => ({ ok: false, status: 429, json: async () => ({ error: { code: 'insufficient_quota' } }) })) as typeof fetch;
    await assert.rejects(generate, /Wyczerpano środki lub limit użycia/);
    globalThis.fetch = (async () => { throw new Error('socket closed'); }) as typeof fetch;
    await assert.rejects(generate, /Nie udało się połączyć/);
    globalThis.fetch = (async () => { const error = new Error('timed out'); error.name = 'TimeoutError'; throw error; }) as typeof fetch;
    await assert.rejects(generate, /Upłynął limit czasu/);
  } finally {
    globalThis.fetch = oldFetch;
    console.error = oldError;
    if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey;
  }
});

test('generator persists an OpenAI response id and resumes using GET without another POST', async () => {
  const oldFetch = globalThis.fetch, oldKey = process.env.OPENAI_API_KEY, oldInfo = console.info;
  const id = 'resume-sense';
  const batch = { results: [{ lexical_sense_id: id, slots: [1, 2, 3, 4].map((position) => ({ position, exercise: exercise(id, position) })) }] };
  const methods: string[] = []; let persisted = '';
  process.env.OPENAI_API_KEY = 'test-key'; console.info = () => {};
  globalThis.fetch = (async (_url, options) => {
    methods.push(options?.method || 'GET');
    if (options?.method === 'POST') return { ok: true, status: 200, json: async () => ({ id: 'resp-saved', status: 'completed', output_text: JSON.stringify(wireBatch(batch)) }) } as Response;
    return { ok: true, status: 200, json: async () => ({ id: 'resp-saved', status: 'completed', output_text: JSON.stringify(batch) }) } as Response;
  }) as typeof fetch;
  try {
    const input = { prepare: async () => ({ lexical_senses: [{ id, lexical_item_it: 'tregua' }] }) };
    const service = new ExerciseGenerator(input as never, new PrismaGenerationContext({ $queryRaw: async () => [] } as never), new ExerciseContentValidator());
    await service.generate([id], { onResponseId: async (value) => { persisted = value; } });
    assert.equal(persisted, 'resp-saved');
    const result = await service.generate([id], { responseId: persisted });
    assert.equal(result.results[0].slots.length, 4);
    assert.deepEqual(methods, ['POST', 'GET']);
  } finally { globalThis.fetch = oldFetch; console.info = oldInfo; if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey; }
});

test('generator handles a refused or incomplete structured response', async () => {
  const oldFetch = globalThis.fetch, oldKey = process.env.OPENAI_API_KEY, oldInfo = console.info;
  process.env.OPENAI_API_KEY = 'test-key'; console.info = () => {};
  const service = new ExerciseGenerator({ prepare: async () => ({ lexical_senses: [] }) } as never, new PrismaGenerationContext({ $queryRaw: async () => [] } as never), new ExerciseContentValidator());
  try {
    globalThis.fetch = (async () => ({ ok: true, json: async () => ({ status: 'completed', output: [{ content: [{ type: 'refusal', refusal: 'no' }] }] }) })) as typeof fetch;
    await assert.rejects(() => service.generate(['s']), /odmówiło/);
    globalThis.fetch = (async () => ({ ok: true, json: async () => ({ status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } }) })) as typeof fetch;
    await assert.rejects(() => service.generate(['s']), /limitu długości/);
    globalThis.fetch = (async () => ({ ok: true, json: async () => ({ status: 'completed', output_text: '{"results":' }) })) as typeof fetch;
    await assert.rejects(() => service.generate(['s']), /niepoprawną serię/);
  } finally { globalThis.fetch = oldFetch; console.info = oldInfo; if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey; }
});

test('grammar aspect and case identifiers must belong to their selected variant', () => {
  const validator = new ExerciseContentValidator();
  const base = exercise('sense', 1);
  const target = { taxonomy_node_id: 'CAT-03-CON-01-VAR-004', case_id: 'PP-01' };
  assert.equal(validator.valid({ ...base, primary_grammar_target: target }, 'sense', 1), true);
  assert.equal(validator.valid({ ...base, primary_grammar_target: { ...target, case_id: 'PP-10},' } }, 'sense', 1), false);
  assert.equal(validator.valid({ ...base, primary_grammar_target: { ...target, aspect_id: 'invented' } }, 'sense', 1), false);
  assert.equal(validator.valid({ ...base, primary_grammar_target: { taxonomy_node_id: 'CAT-01-CON-01-VAR-004', aspect_id: 'common_fixed_uses' } }, 'sense', 1), true);
  assert.equal(validator.valid({ ...base, primary_grammar_target: { taxonomy_node_id: 'CAT-01-CON-01-VAR-004', case_id: 'PP-01' } }, 'sense', 1), false);
});
