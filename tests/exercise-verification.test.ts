import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ExerciseVerificationService } from '../src/verification/exercise-verification.service';

test('coverage counts lexical items and distinguishes their meanings without a valid exercise', async () => {
  const exercise = (id: string, contentJson: string) => ({ id, position: 1, contentJson });
  const senses = [
    { id: 'a', language: 'it', lexicalItem: 'filtro', definition: 'przedmiot', clozeExercises: [exercise('e1', '{"ok":true}')] },
    { id: 'b', language: 'it', lexicalItem: 'filtro', definition: 'eliksir', clozeExercises: [] },
    { id: 'c', language: 'it', lexicalItem: 'gatto', definition: 'kot', clozeExercises: [exercise('e2', '{broken')] },
    { id: 'd', language: 'it', lexicalItem: 'casa', definition: 'dom', clozeExercises: [exercise('e3', '{"ok":true}')] },
  ];
  const db = { lexicalSense: { findMany: async () => senses } };
  const validator = { valid: (item: any) => item.ok === true };
  const result = await new ExerciseVerificationService(db as never, validator as never).coverage();
  assert.deepEqual({ items: result.checkedItems, meanings: result.checkedMeanings, missingItems: result.missingItems, missingMeanings: result.missingMeanings }, { items: 3, meanings: 4, missingItems: 2, missingMeanings: 2 });
  assert.deepEqual(result.missing.map((entry) => [entry.lexicalItem, entry.definition, entry.reason]), [['filtro', 'eliksir', 'no_exercises'], ['gatto', 'kot', 'no_valid_exercises']]);
});

test('quality checks all saved exercises and submits complete sentences for AI review', async () => {
  const content = { prompt: [{ text: 'Do ' }, { gap_id: 'a' }, { text: ' oggi.' }], answer_keys: { one: { fragments: { a: 'voce' } } }, sentence_pl: 'Daję głos dziś.', ok: true };
  const rows = [
    { id: 'good', lexicalSenseId: 's1', position: 1, contentJson: JSON.stringify(content), lexicalSense: { lexicalItem: 'voce', definition: 'głos' }, verification: null },
    { id: 'bad', lexicalSenseId: 's2', position: 1, contentJson: '{}', lexicalSense: { lexicalItem: 'casa', definition: 'dom' }, verification: null },
  ];
  const db: any = { clozeExercise: { findMany: async (query: any) => query.where ? rows.filter((row) => query.where.id.in.includes(row.id)) : rows, findUnique: async (query: any) => rows.find((row) => row.id === query.where.id) }, exerciseVerification: { upsert: async () => ({}) } };
  db.$transaction = async (fn: any) => fn(db);
  const service = new ExerciseVerificationService(db as never, { valid: (item: any) => !!item.ok });
  const inventory = await service.qualityInventory();
  assert.deepEqual(inventory.ids, ['good']);
  assert.equal(inventory.invalid[0].id, 'bad');
  const oldFetch = global.fetch; const oldKey = process.env.OPENAI_API_KEY; const oldModel = process.env.OPENAI_MODEL; const oldExerciseModel = process.env.OPENAI_EXERCISE_MODEL;
  process.env.OPENAI_API_KEY = 'test'; process.env.OPENAI_MODEL = 'test-model'; delete process.env.OPENAI_EXERCISE_MODEL;
  try {
    global.fetch = (async (_url: any, request: any) => {
      const body = JSON.parse(request.body);
      assert.equal(body.model, 'test-model');
      assert.deepEqual(JSON.parse(body.input)[0].sentences_it, ['Do voce oggi.']);
      assert.equal(JSON.parse(body.input)[0].id, 1);
      return new Response(JSON.stringify({ output_text: JSON.stringify({ results: [{ id: 1, verdict: 'problem', explanation: 'Znaczenie jest inne.' }] }) }), { status: 200 });
    }) as typeof fetch;
    const result = await service.qualityBatch(['good']);
    assert.equal(result[0].id, 'good');
    assert.equal(result[0].explanation, 'Znaczenie jest inne.');
    assert.equal(result[0].lexicalItem, 'voce');
    global.fetch = (async () => new Response(JSON.stringify({ output_text: '{"results":[]}' }), { status: 200 })) as typeof fetch;
    await assert.rejects(service.qualityBatch(['good']), /niepełną lub niepoprawną/);
    await assert.rejects(service.qualityBatch(['good', 'good']), /różnych identyfikatorów/);
  } finally {
    global.fetch = oldFetch;
    for (const [key, value] of [['OPENAI_API_KEY', oldKey], ['OPENAI_MODEL', oldModel], ['OPENAI_EXERCISE_MODEL', oldExerciseModel]] as const) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  }
});
