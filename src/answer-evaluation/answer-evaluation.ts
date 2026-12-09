/** The information needed to evaluate a cloze response, independent of storage and generation. */
export interface AnswerExercise {
  prompt: Array<{ text: string } | { gap_id: string }>;
  gaps: string[];
  answer_keys: Record<string, { fragments: Record<string, string> }>;
}

export function evaluateAnswer(exercise: AnswerExercise, responses: Record<string, string>): { correct: boolean; sentence: string } {
  const keys = Object.values(exercise.answer_keys);
  const matches = (key: { fragments: Record<string, string> }) =>
    exercise.gaps.every((gap) => responses[gap]?.trim() === key.fragments[gap]);
  const selected = keys.find(matches) ?? keys[0];
  return {
    correct: keys.some(matches),
    sentence: exercise.prompt.map((part) => 'text' in part ? part.text : selected.fragments[part.gap_id]).join(''),
  };
}
