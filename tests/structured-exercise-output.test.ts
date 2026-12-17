import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeStructuredResult, structuredExerciseSchema } from '../src/exercise-generation/structured-output';
import { ExerciseContentValidator } from '../src/exercise-catalog/exercise-content';

test('structured transport supports multiple gaps, observations, optional target fields and failure slots', () => {
  const value = { results: [{ lexical_sense_id: 's', slots: [
    { position: 1, exercise: { exercise_id: 'e', task_type: 'fill_blank', lexical_sense_id: 's', prompt: [{ gap_id: 'g1' }, { text: ' è ' }, { gap_id: 'g2' }], sentence_pl: 'Ona przeciągnęła się.', hints: [], intent: 'practice', difficulty: 'easy', gaps: ['g1', 'g2'], answer: { fragments: [{ gap_id: 'g1', word: 'si' }, { gap_id: 'g2', word: 'stirata' }], observations: [{ taxonomy_node_id: 't', evidence_class: 'direct' }] }, primary_grammar_target: { taxonomy_node_id: 't', aspect_id: null, case_id: 'PP-01' } } },
    { position: 2, failure: { attempts: 3, reason: 'Brak jednoznacznego zadania' } },
  ] }] };
  const result = decodeStructuredResult(value)!;
  const ex = result.results[0].slots[0].exercise!;
  assert.deepEqual({ ...ex.answer_keys.main.fragments }, { g1: 'si', g2: 'stirata' });
  assert.deepEqual(ex.primary_grammar_target, { taxonomy_node_id: 't', case_id: 'PP-01' });
  assert.equal(ex.success_checks_by_answer_key.main[0].taxonomy_node_id, 't');
  assert.equal(result.results[0].slots[1].failure?.attempts, 3);
  value.results[0].slots[0].exercise!.answer.fragments.push({ gap_id: 'g1', word: 'si' });
  assert.equal(decodeStructuredResult(value), null);
});

test('vocabulary-only output has no target or grammar observations', () => {
  const exercise = { exercise_id: 'lexical', task_type: 'fill_blank', lexical_sense_id: 's', prompt: [{ text: 'Con ' }, { gap_id: 'g' }, { text: '.' }], sentence_pl: 'Z determinacją.', hints: [], intent: 'practice', difficulty: 'easy', gaps: ['g'], answer: { fragments: [{ gap_id: 'g', word: 'fermezza' }], observations: [] as Array<{ taxonomy_node_id: string; evidence_class: string }> }, primary_grammar_target: null };
  const decoded = decodeStructuredResult({ results: [{ lexical_sense_id: 's', slots: [{ position: 1, exercise }] }] });
  assert.ok(decoded);
  const result = decoded.results[0].slots[0].exercise!;
  assert.equal(result.primary_grammar_target, null);
  assert.equal(new ExerciseContentValidator().valid(result, 's', 1), true);
  exercise.answer.observations.push({ taxonomy_node_id: 'CAT-01-CON-02-VAR-002', evidence_class: 'direct' });
  const contradictory = decodeStructuredResult({ results: [{ lexical_sense_id: 's', slots: [{ position: 1, exercise }] }] })!;
  assert.equal(new ExerciseContentValidator().valid(contradictory.results[0].slots[0].exercise!, 's', 1), false);
});

test('structured schema uses required, closed objects and supported unions', () => {
  const visit = (value: any) => {
    if (!value || typeof value !== 'object') return;
    if (value.type === 'object') {
      assert.equal(value.additionalProperties, false);
      assert.deepEqual(value.required, Object.keys(value.properties));
    }
    assert.equal('oneOf' in value, false);
    for (const child of Object.values(value)) visit(child);
  };
  visit(structuredExerciseSchema);
  assert.equal(decodeStructuredResult({ results: [{ lexical_sense_id: 's', slots: [{ position: 1, exercise: { prompt: [{ bad: 'tekst' }] } }] }] }), null);
});
