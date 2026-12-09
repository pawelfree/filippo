import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BadGatewayException, ConflictException, HttpException, HttpStatus, UnauthorizedException } from '@nestjs/common';
import Ajv2020 from 'ajv/dist/2020';
import { PrismaService } from '../database/prisma.service';
import { ExerciseGenerationInputService } from '../exercise-generation-input/exercise-generation-input.service';
import { projectTaxonomyForGeneration } from './taxonomy-generation-input';
import { readGrammarProfile } from '../profile/grammar-observations';
import type { CompetenceProfile } from '../profile/profile.types';

type Part = { text: string } | { gap_id: string };
export type Exercise = {
  exercise_id: string; lexical_sense_id: string; task_type: 'fill_blank';
  prompt: Part[]; sentence_pl: string; hints: string[]; intent: string; difficulty: string;
  gaps: string[]; answer_keys: Record<string, { fragments: Record<string, string> }>;
  success_checks_by_answer_key: Record<string, Array<{ taxonomy_node_id: string; evidence_class: string }>>;
  primary_grammar_target: { taxonomy_node_id: string };
};
type Slot = { position: number; exercise?: Exercise; failure?: { attempts: number; reason: string } };
export type GenerationResult = { results: Array<{ lexical_sense_id: string; slots: Slot[] }> };

const root = join(process.cwd(), '.ai/docs/generate-lexical-exercises');
const reference = (name: string) => readFileSync(join(root, 'references', name), 'utf8');
const ajv = new Ajv2020({ strict: false, validateFormats: false, allErrors: true });
ajv.addSchema(JSON.parse(reference('exercise.schema.json')), 'exercise.schema.json');
const validateExercise = ajv.getSchema<Exercise>('exercise.schema.json')!;
const validateResult = ajv.compile<GenerationResult>(JSON.parse(reference('generation_result.schema.json')));
const taxonomyText = readFileSync(join(process.cwd(), '.ai/docs/grammar_taxonomy/taxonomy.json'));
const taxonomy = JSON.parse(taxonomyText.toString()) as Record<string, any>;
const profile = JSON.parse(readFileSync(join(process.cwd(), '.ai/docs/competence_profile/profile.json'), 'utf8')) as Record<string, any>;
const taxonomyHash = createHash('sha256').update(taxonomyText).digest('hex');
const model = process.env.OPENAI_EXERCISE_MODEL || process.env.OPENAI_MODEL || 'gpt-5';
export function parseJson<T>(value: string, fallback: T): T { try { return JSON.parse(value) as T; } catch { return fallback; } }
function openAiGenerationFailure(status: number, body: unknown): Error {
  const error = typeof body === 'object' && body !== null && 'error' in body ? body.error : undefined;
  const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : undefined;
  if (status === 401) return new UnauthorizedException('OpenAI odrzuciło klucz API. Sprawdź aktywną wartość OPENAI_API_KEY na serwerze.');
  if (status === 429) {
    const messages: Record<string, string> = {
      credit_balance_exhausted: 'Wyczerpano środki API OpenAI. Dodaj kredyty w ustawieniach rozliczeń.',
      insufficient_quota: 'Wyczerpano środki lub limit użycia API OpenAI. Sprawdź rozliczenia i limity projektu.',
      organization_spend_limit_exceeded: 'Osiągnięto limit wydatków organizacji OpenAI.',
      project_spend_limit_exceeded: 'Osiągnięto limit wydatków projektu OpenAI.',
      organization_usage_limit_exceeded: 'Osiągnięto miesięczny limit użycia organizacji OpenAI.',
      rate_limit_exceeded: 'OpenAI chwilowo ogranicza liczbę żądań. Spróbuj ponownie później.',
    };
    return new HttpException(messages[code || ''] || 'OpenAI odrzuciło żądanie z powodu limitu. Sprawdź rozliczenia i limity projektu.', HttpStatus.TOO_MANY_REQUESTS);
  }
  return new BadGatewayException(`OpenAI zwróciło błąd HTTP ${status}.`);
}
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

export class ExerciseGenerator {
  constructor(private readonly prisma: PrismaService, private readonly input: ExerciseGenerationInputService) {}
  async generate(ids: string[]): Promise<GenerationResult> {
    if (!process.env.OPENAI_API_KEY) throw new BadGatewayException('Brak konfiguracji OpenAI na serwerze.');
    const activeProfile = await readGrammarProfile(this.prisma, profile as CompetenceProfile);
    if (activeProfile.taxonomy?.sha256 !== taxonomyHash || activeProfile.taxonomy?.schema_version !== taxonomy.schema_version) throw new ConflictException('Profil i taksonomia mają różne wersje.');
    const lexical = (await this.input.prepare(ids)).lexical_senses;
    const context = {
      lexical_senses: lexical,
      taxonomy: projectTaxonomyForGeneration(taxonomy, taxonomyHash),
      competence_profile: {
        taxonomy: activeProfile.taxonomy, estimated_user_level: activeProfile.estimated_user_level,
        competencies: activeProfile.competencies,
      },
    };
    const instructions = `${readFileSync(join(root, 'SKILL.md'), 'utf8')}\n\n${reference('generation_rules.md')}\n\nExercise schema:\n${reference('exercise.schema.json')}\n\nBatch schema:\n${reference('generation_result.schema.json')}\n\nThe server has already validated the complete profile and taxonomy files, including their schema versions and SHA-256. The input contains every taxonomy category, construction, variant and relation plus every learner competency, projected to fields needed for exercise selection. The original file hash is supplied for consistency; do not hash this projection or reject it for omitting editorial metadata. Apply the skill rules to these candidates. Return the batch JSON object only. Every successful exercise requires a full Polish sentence_pl. A failure slot must state attempts (0–3) and reason.`;
    const url = process.env.OPENAI_RESPONSES_URL || 'https://api.openai.com/v1/responses';
    const headers = { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'content-type': 'application/json' };
    const request = async (endpoint: string, options: RequestInit): Promise<any> => {
      let response: Response;
      try { response = await fetch(endpoint, options); }
      catch (error) {
        const name = error instanceof Error ? error.name : 'UnknownError';
        const cause = error instanceof Error && error.cause && typeof error.cause === 'object' && 'code' in error.cause ? String(error.cause.code) : undefined;
        console.error('[Cloze generation connection failure]', { name, cause });
        throw new BadGatewayException(name === 'TimeoutError' || name === 'AbortError' ? 'Upłynął limit czasu połączenia z OpenAI.' : 'Nie udało się połączyć z OpenAI.');
      }
      let body: any;
      try { body = await response.json(); } catch { throw new BadGatewayException('OpenAI zwróciło nieczytelną odpowiedź.'); }
      if (!response.ok) {
        const code = typeof body?.error?.code === 'string' ? body.error.code : undefined;
        console.error('[Cloze generation API failure]', { lexicalSenseIds: ids, status: response.status, code });
        throw openAiGenerationFailure(response.status, body);
      }
      return body;
    };
    let raw = await request(url, {
      method: 'POST', headers,
      body: JSON.stringify({ model, instructions, input: JSON.stringify(context), max_output_tokens: 12000 + (ids.length - 1) * 5000, background: true }),
      signal: AbortSignal.timeout(60_000),
    }) as { id?: string; status?: string; incomplete_details?: { reason?: string }; output_text?: string; output?: Array<{ content?: Array<{ type?: string; text?: string }> }> };
    const deadline = Date.now() + 15 * 60_000;
    let pollFailures = 0;
    while (raw.status === 'queued' || raw.status === 'in_progress') {
      if (!raw.id) throw new BadGatewayException('OpenAI nie podało identyfikatora generowania.');
      if (Date.now() >= deadline) throw new BadGatewayException('OpenAI nie zakończyło generowania w ciągu 15 minut.');
      await new Promise((resolve) => setTimeout(resolve, 2000));
      try {
        raw = await request(`${url}/${encodeURIComponent(raw.id)}`, { headers, signal: AbortSignal.timeout(30_000) });
        pollFailures = 0;
      } catch (error) {
        if (!(error instanceof BadGatewayException) || ++pollFailures >= 3) throw error;
      }
    }
    if (raw.status === 'incomplete') throw new BadGatewayException(raw.incomplete_details?.reason === 'max_output_tokens' ? 'OpenAI przerwało generowanie po osiągnięciu limitu długości odpowiedzi.' : 'OpenAI zwróciło niepełną odpowiedź.');
    if (raw.status !== 'completed') throw new BadGatewayException(`OpenAI zakończyło generowanie stanem: ${raw.status || 'nieznany'}.`);
    console.info('[Cloze generation response]', { lexicalSenseIds: ids, status: raw.status, response: raw });
    const text = raw.output_text || raw.output?.flatMap((item) => item.content || []).filter((part) => part.type === 'output_text').map((part) => part.text).join('');
    const generated = parseJson<GenerationResult>(text || '', {} as GenerationResult);
    if (!validateResult(generated) || generated.results.length !== ids.length || new Set(generated.results.map((result) => result.lexical_sense_id)).size !== ids.length || generated.results.some((result) => !ids.includes(result.lexical_sense_id))) throw new BadGatewayException('OpenAI zwróciło niepoprawną serię ćwiczeń.');
    const exerciseIds = generated.results.flatMap((result) => result.slots.flatMap((slot) => slot.exercise ? [slot.exercise.exercise_id] : []));
    if (new Set(exerciseIds).size !== exerciseIds.length || generated.results.some((result) => new Set(result.slots.map((slot) => slot.position)).size !== 4 || result.slots.some((slot) => slot.exercise && !validContent(slot.exercise, result.lexical_sense_id, slot.position)))) throw new BadGatewayException('OpenAI zwróciło niespójne ćwiczenia.');
    return generated;
  }
}
