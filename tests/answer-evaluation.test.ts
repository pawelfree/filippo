import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateAnswer } from '../src/answer-evaluation/answer-evaluation';

const exercise = {
  prompt: [{ text: 'Ho ' }, { gap_id: 'a' }, { text: ' ' }, { gap_id: 'b' }, { text: '.' }],
  gaps: ['a', 'b'],
  answer_keys: { answer: { fragments: { a: 'avuto', b: 'ragione' } } },
};

test('answer evaluation checks every fragment and returns the completed sentence', () => {
  assert.deepEqual(evaluateAnswer(exercise, { a: ' avuto ', b: 'ragione' }), { correct: true, sentence: 'Ho avuto ragione.' });
  assert.deepEqual(evaluateAnswer(exercise, { a: 'avuto', b: 'rag' }), { correct: false, sentence: 'Ho avuto ragione.' });
  assert.equal(evaluateAnswer(exercise, { a: 'errato', b: 'ragione' }).correct, false);
});
