import type { Exercise } from '../exercise-generation/exercise.types';

// Mandatory standard preposition + definite article combinations. Do not include
// "con" or "per": their contracted forms are optional or generally disfavoured.
const splitContraction = /(?<![\p{L}\p{M}'’])(?:a|di|da|in|su)\s+(?:(?:il|lo|la|i|gli|le)(?![\p{L}\p{M}'’])|l['’](?=[\p{L}]))/iu;

export function hasSplitItalianContraction(exercise: Exercise, fragments: Record<string, string>): boolean {
  const sentence = exercise.prompt.map((part) => 'text' in part ? part.text : fragments[part.gap_id]).join('');
  return splitContraction.test(sentence);
}
