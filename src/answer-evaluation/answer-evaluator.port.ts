/** The information needed to evaluate a cloze response, independent of storage and generation. */
export interface AnswerExercise {
  prompt: Array<{ text: string } | { gap_id: string }>;
  gaps: string[];
  answer_keys: Record<string, { fragments: Record<string, string> }>;
}

export const ANSWER_EVALUATOR = Symbol('ANSWER_EVALUATOR');
export interface AnswerEvaluatorPort {
  evaluate(exercise: AnswerExercise, responses: Record<string, string>): { correct: boolean; sentence: string };
}
