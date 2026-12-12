import type { AnswerExercise } from './answer-evaluator.port';

const normalizeApostrophes = (value: string) => value.replace(/[‘’ʼ＇]/gu, "'");

export function evaluateAnswer(exercise: AnswerExercise, responses: Record<string, string>): { correct: boolean; sentence: string } {
  const keys = Object.values(exercise.answer_keys);
  const matches = (key: { fragments: Record<string, string> }) =>
    exercise.gaps.every((gap) => typeof responses[gap] === 'string' && typeof key.fragments[gap] === 'string' && normalizeApostrophes(responses[gap].trim()) === normalizeApostrophes(key.fragments[gap]));
  const selected = keys.find(matches) ?? keys[0];
  return {
    correct: keys.some(matches),
    sentence: exercise.prompt.map((part) => 'text' in part ? part.text : selected.fragments[part.gap_id]).join(''),
  };
}
