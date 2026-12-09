import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020';
import type { Exercise } from '../exercise-generation/exercise.types';

const read = (path: string) => JSON.parse(readFileSync(join(process.cwd(), path), 'utf8'));
const schema = read('.ai/docs/generate-lexical-exercises/references/exercise.schema.json');
const validateExercise = new Ajv2020({ strict: false, validateFormats: false, allErrors: true }).compile<Exercise>(schema);
const taxonomy = read('.ai/docs/grammar_taxonomy/taxonomy.json');
const profile = read('.ai/docs/competence_profile/profile.json');
export function parseJson<T>(value: string, fallback: T): T { try { return JSON.parse(value) as T; } catch { return fallback; } }
export function validContent(exercise: Exercise, id: string, position: number): boolean {
  if (!validateExercise(exercise) || exercise.lexical_sense_id !== id || !exercise.sentence_pl.trim()) return false;
  const seen = exercise.prompt.filter((part): part is { gap_id: string } => 'gap_id' in part).map((part) => part.gap_id);
  if (seen.length !== exercise.gaps.length || new Set(seen).size !== seen.length || seen.some((gap) => !exercise.gaps.includes(gap))) return false;
  if (Object.keys(exercise.answer_keys).length !== Object.keys(exercise.success_checks_by_answer_key).length) return false;
  for (const [key, answer] of Object.entries(exercise.answer_keys)) {
    if (!exercise.success_checks_by_answer_key[key] || Object.keys(answer.fragments).length !== seen.length || seen.some((gap) => !answer.fragments[gap])) return false;
    if (exercise.success_checks_by_answer_key[key].some((check) => !taxonomy.variants.some((variant: any) => variant.id === check.taxonomy_node_id))) return false;
  }
  return position >= 1 && position <= 4
    && taxonomy.variants.some((variant: any) => variant.id === exercise.primary_grammar_target.taxonomy_node_id)
    && profile.competencies.some((competency: any) => competency.taxonomy_node_id === exercise.primary_grammar_target.taxonomy_node_id);
}

