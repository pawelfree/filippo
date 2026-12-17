import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020';
import type { ExerciseValidatorPort } from './exercise-validator.port';
import type { Exercise } from '../exercise-generation/exercise.types';
import { hasSplitItalianContraction } from './italian-contractions';

const read = (path: string) => JSON.parse(readFileSync(join(process.cwd(), path), 'utf8'));
const schema = read('.ai/docs/generate-lexical-exercises/references/exercise.schema.json');
const validateExercise = new Ajv2020({ strict: false, validateFormats: false, allErrors: true }).compile<Exercise>(schema);
const taxonomy = read('.ai/docs/grammar_taxonomy/taxonomy.json');
const profile = read('.ai/docs/competence_profile/profile.json');
export function validContent(exercise: Exercise, id: string, position: number, taxonomyRules = taxonomy, profileRules = profile): boolean {
  if (!validateExercise(exercise) || exercise.lexical_sense_id !== id || !exercise.sentence_pl.trim()) return false;
  const seen = exercise.prompt.filter((part): part is { gap_id: string } => 'gap_id' in part).map((part) => part.gap_id);
  if (seen.length !== exercise.gaps.length || new Set(seen).size !== seen.length || seen.some((gap) => !exercise.gaps.includes(gap))) return false;
  if (Object.keys(exercise.answer_keys).length !== Object.keys(exercise.success_checks_by_answer_key).length) return false;
  for (const [key, answer] of Object.entries(exercise.answer_keys)) {
    if (!exercise.success_checks_by_answer_key[key] || Object.keys(answer.fragments).length !== seen.length || seen.some((gap) => !answer.fragments[gap])) return false;
    if (hasSplitItalianContraction(exercise, answer.fragments)) return false;
    if (exercise.success_checks_by_answer_key[key].some((check) => !taxonomyRules.variants.some((variant: any) => variant.id === check.taxonomy_node_id))) return false;
    if (exercise.primary_grammar_target === null && exercise.success_checks_by_answer_key[key].length) return false;
  }
  if (exercise.primary_grammar_target === null) return position >= 1 && position <= 4;
  const target = exercise.primary_grammar_target as { taxonomy_node_id: string; aspect_id?: string; case_id?: string };
  const variant = taxonomyRules.variants.find((item: any) => item.id === target.taxonomy_node_id);
  if (!variant) return false;
  const cases = [...(variant.operational_profile?.rule_cases ?? []), ...(variant.operational_profile?.normative_cases ?? [])];
  const selectedCase = target.case_id ? cases.find((item: any) => item.case_id === target.case_id) : undefined;
  if (target.case_id && !selectedCase) return false;
  if (target.aspect_id && !variant.cefr?.aspects?.some((item: any) => item.aspect_id === target.aspect_id)
    && !selectedCase?.cefr?.aspects?.some((item: any) => item.aspect_id === target.aspect_id)) return false;
  return position >= 1 && position <= 4
    && profileRules.competencies.some((competency: any) => competency.taxonomy_node_id === target.taxonomy_node_id);
}


export class ExerciseContentValidator implements ExerciseValidatorPort {
  constructor(private readonly taxonomyRules = taxonomy, private readonly profileRules = profile) {}
  valid(exercise: Exercise, id: string, position: number): boolean { return validContent(exercise, id, position, this.taxonomyRules, this.profileRules); }
}
