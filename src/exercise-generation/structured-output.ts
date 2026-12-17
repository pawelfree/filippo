import Ajv from 'ajv';
import type { GenerationResult } from './exercise.types';

// A wire contract using the JSON Schema subset accepted by Structured Outputs.
const string = { type: 'string' };
const object = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const array = (items: unknown) => ({ type: 'array', items });
const optionalString = { type: ['string', 'null'] };
const observation = object({ taxonomy_node_id: string, evidence_class: { type: 'string', enum: ['direct', 'indirect'] } });
const target = object({ taxonomy_node_id: string, aspect_id: optionalString, case_id: optionalString });
const part = { anyOf: [object({ text: string }), object({ gap_id: string })] };
const exercise = object({
  exercise_id: string, task_type: { type: 'string', enum: ['fill_blank'] }, lexical_sense_id: string,
  prompt: array(part), sentence_pl: string, hints: array(string),
  intent: { type: 'string', enum: ['practice', 'light_diagnosis', 'review'] },
  difficulty: { type: 'string', enum: ['easy', 'standard', 'challenge'] }, gaps: array(string),
  answer: object({ fragments: array(object({ gap_id: string, word: string })), observations: array(observation) }),
  primary_grammar_target: { anyOf: [target, { type: 'null' }] },
});
const slot = { anyOf: [object({ position: { type: 'integer' }, exercise }), object({ position: { type: 'integer' }, failure: object({ attempts: { type: 'integer' }, reason: string }) })] };
export const structuredExerciseSchema = object({ results: array(object({ lexical_sense_id: string, slots: array(slot) })) });
const validateWire = new Ajv({ allErrors: true }).compile(structuredExerciseSchema);

/** Convert a successful strict response to the existing internal generation contract. */
export function decodeStructuredResult(value: unknown): GenerationResult | null {
  if (!validateWire(value)) return null;
  const data = value as { results: Array<{ lexical_sense_id: string; slots: Array<{ position: number; failure?: { attempts: number; reason: string }; exercise?: any }> }> };
  try {
    return { results: data.results.map((result) => ({ lexical_sense_id: result.lexical_sense_id, slots: result.slots.map((slot) => {
      if (slot.failure) return { position: slot.position, failure: slot.failure };
      const { answer, primary_grammar_target: target, ...rest } = slot.exercise;
      const fragments: Record<string, string> = Object.create(null);
      for (const fragment of answer.fragments) {
        if (Object.hasOwn(fragments, fragment.gap_id)) throw new Error('duplicate gap');
        fragments[fragment.gap_id] = fragment.word;
      }
      const { aspect_id, case_id, ...base } = target ?? {};
      return { position: slot.position, exercise: { ...rest, primary_grammar_target: target === null ? null : { ...base, ...(aspect_id === null ? {} : { aspect_id }), ...(case_id === null ? {} : { case_id }) }, answer_keys: { main: { fragments } }, success_checks_by_answer_key: { main: answer.observations } } };
    }) })) };
  } catch { return null; }
}
