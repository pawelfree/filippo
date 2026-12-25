import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OpenAiMeaningGenerator } from '../src/meaning-generation/openai-meaning-generator';
import { PrismaGenerationContext } from './helpers/prisma-generation-context';
import { ExerciseContentValidator } from '../src/exercise-catalog/exercise-content';

test('both generators use environment models and fail clearly when none is configured', async () => {
  const previous = { key: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL, exercise: process.env.OPENAI_EXERCISE_MODEL, fetch: globalThis.fetch };
  process.env.OPENAI_API_KEY = 'test-key'; process.env.OPENAI_MODEL = 'configured-model'; delete process.env.OPENAI_EXERCISE_MODEL;
  const models: string[] = [];
  globalThis.fetch = (async (_url, options) => {
    models.push(JSON.parse(String(options?.body)).model);
    return { ok: false, status: 401, json: async () => ({ error: { code: 'invalid_api_key' } }) } as Response;
  }) as typeof fetch;
  try {
    const meaning = new OpenAiMeaningGenerator({ existingFor: async () => [] } as never, {} as never);
    const { ExerciseGenerator } = await import('../src/exercise-generation/openai-exercise-generator');
    const context = new PrismaGenerationContext({ grammarObservation: { findMany: async () => [] } } as never);
    const exercise = new ExerciseGenerator({ prepare: async () => ({ lexical_senses: [] }) } as never, context, new ExerciseContentValidator());
    await assert.rejects(() => meaning.generate(['casa']));
    await assert.rejects(() => exercise.generate(['sense']));
    assert.deepEqual(models, ['configured-model', 'configured-model']);
    process.env.OPENAI_EXERCISE_MODEL = 'exercise-model';
    await assert.rejects(() => exercise.generate(['sense']));
    assert.equal(models[2], 'exercise-model');
    delete process.env.OPENAI_MODEL; delete process.env.OPENAI_EXERCISE_MODEL;
    await assert.rejects(() => meaning.generate(['casa']), /OPENAI_MODEL/);
    await assert.rejects(() => exercise.generate(['sense']), /OPENAI_MODEL/);
    assert.equal(models.length, 3, 'missing model must not trigger an API call');
  } finally {
    globalThis.fetch = previous.fetch;
    for (const [key, value] of Object.entries({ OPENAI_API_KEY: previous.key, OPENAI_MODEL: previous.model, OPENAI_EXERCISE_MODEL: previous.exercise })) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test('meaning generation reports model_not_found as a configuration problem', async () => {
  const { openAiFailure } = await import('../src/meaning-generation/openai-meaning-rules');
  assert.match(openAiFailure(404, { error: { code: 'model_not_found' } }).message, /OPENAI_MODEL/);
  assert.doesNotMatch(openAiFailure(404, { error: { code: 'other' } }).message, /OPENAI_MODEL/);
});

test('only a confirmed request rate limit allows a fresh exercise submission to be retried', async () => {
  const previous = { key: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL, fetch: globalThis.fetch };
  process.env.OPENAI_API_KEY = 'test-key'; process.env.OPENAI_MODEL = 'test-model';
  try {
    const { ExerciseGenerator } = await import('../src/exercise-generation/openai-exercise-generator');
    const { BackgroundStartRateLimited } = await import('../src/exercise-generation/exercise-generator.port');
    const context = new PrismaGenerationContext({ grammarObservation: { findMany: async () => [] } } as never);
    const exercise = new ExerciseGenerator({ prepare: async () => ({ lexical_senses: [] }) } as never, context, new ExerciseContentValidator());
    globalThis.fetch = (async () => new Response(JSON.stringify({ error: { code: 'rate_limit_exceeded' } }), { status: 429, headers: { 'Retry-After': '60' } })) as typeof fetch;
    await assert.rejects(() => exercise.generate(['sense']), (error: unknown) => error instanceof BackgroundStartRateLimited && error.retryAfterMs === 60_000);
    globalThis.fetch = (async () => new Response(JSON.stringify({ error: { code: 'insufficient_quota' } }), { status: 429 })) as typeof fetch;
    await assert.rejects(() => exercise.generate(['sense']), (error: unknown) => !(error instanceof BackgroundStartRateLimited) && error instanceof Error && /limit/.test(error.message));
  } finally {
    globalThis.fetch = previous.fetch;
    if (previous.key === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previous.key;
    if (previous.model === undefined) delete process.env.OPENAI_MODEL; else process.env.OPENAI_MODEL = previous.model;
  }
});
