import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ExerciseContentValidator } from '../src/exercise-catalog/exercise-content';
import type { Exercise } from '../src/exercise-generation/exercise.types';

const validator = new ExerciseContentValidator();
function exercise(prompt: Exercise['prompt'], fragments: Record<string, string>): Exercise {
  return {
    exercise_id: 'sample-1', lexical_sense_id: 'sense', task_type: 'fill_blank', prompt,
    sentence_pl: 'Kampanie dają głos pracownikom.', hints: [], intent: 'practice', difficulty: 'easy',
    gaps: Object.keys(fragments), answer_keys: { main: { fragments } },
    success_checks_by_answer_key: { main: [{ taxonomy_node_id: 'CAT-01-CON-02-VAR-002', evidence_class: 'direct' }] },
    primary_grammar_target: { taxonomy_node_id: 'CAT-01-CON-02-VAR-002' },
  };
}

test('rejects split contractions after reconstructing the full sentence across gap boundaries', () => {
  const cases: Array<[Exercise['prompt'], Record<string, string>]> = [
    [[{ text: 'Queste campagne ' }, { gap_id: 'g' }, { text: ' i lavoratori precari.' }], { g: 'a' }],
    [[{ text: 'Parlo ' }, { gap_id: 'g' }, { text: ' amico.' }], { g: 'di il' }],
    [[{ text: 'Andiamo in ' }, { gap_id: 'g' }, { text: ' casa.' }], { g: 'la' }],
    [[{ text: 'Parlo ' }, { gap_id: 'a' }, { text: ' ' }, { gap_id: 'b' }, { text: ' amico.' }], { a: 'di', b: 'il' }],
    [[{ text: 'Andiamo SU LE scale. ' }, { gap_id: 'g' }], { g: 'subito' }],
    [[{ text: 'Parlo di ' }, { gap_id: 'g' }, { text: 'amico.' }], { g: "l'" }],
  ];
  for (const [prompt, fragments] of cases) assert.equal(validator.valid(exercise(prompt, fragments), 'sense', 1), false);
});

test('accepts contracted forms, optional con forms, elision and unrelated word fragments', () => {
  const cases: Array<[Exercise['prompt'], Record<string, string>]> = [
    [[{ text: 'Queste campagne danno voce ' }, { gap_id: 'g' }, { text: ' lavoratori.' }], { g: 'ai' }],
    [[{ text: 'Parlo ' }, { gap_id: 'g' }, { text: " amico." }], { g: "dell'" }],
    [[{ text: 'Parlo con ' }, { gap_id: 'g' }, { text: ' lavoratore.' }], { g: 'il' }],
    [[{ text: 'Vado ' }, { gap_id: 'g' }, { text: ' treno.' }], { g: 'in' }],
    [[{ text: 'Mi diverto ' }, { gap_id: 'g' }, { text: '.' }], { g: 'molto' }],
  ];
  for (const [prompt, fragments] of cases) assert.equal(validator.valid(exercise(prompt, fragments), 'sense', 1), true);
});
