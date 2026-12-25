import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BadGatewayException, ConflictException, HttpException, HttpStatus, UnauthorizedException } from '@nestjs/common';
import { openAiModel } from '../shared/openai-model';
import Ajv2020 from 'ajv/dist/2020';
import type { ExerciseInputPort } from '../exercise-generation-input/exercise-input.port';
import { projectTaxonomyForGeneration } from './taxonomy-generation-input';
import { parseJson } from '../shared/json';
import type { ExerciseValidatorPort } from '../exercise-catalog/exercise-validator.port';
import type { GenerationContextPort } from './generation-context.port';

import type { Exercise, GenerationResult } from './exercise.types';
import { structuredExerciseSchema, decodeStructuredResult } from './structured-output';
import { splitMultiwordGaps } from './split-multiword-gaps';
import { BackgroundResponsePending, BackgroundResponseRetryable, BackgroundResponseUnavailable, BackgroundStartRateLimited, type ExerciseGenerationResume } from './exercise-generator.port';
import { retryAfterMs } from '../background-tasks/retry-after';
export type { Exercise, GenerationResult } from './exercise.types';

const root = join(process.cwd(), '.ai/docs/generate-lexical-exercises');
const reference = (name: string) => readFileSync(join(root, 'references', name), 'utf8');
const ajv = new Ajv2020({ strict: false, validateFormats: false, allErrors: true });
ajv.addSchema(JSON.parse(reference('exercise.schema.json')), 'exercise.schema.json');
const validateResult = ajv.compile<GenerationResult>(JSON.parse(reference('generation_result.schema.json')));
function openAiGenerationFailure(status: number, body: unknown): Error {
  const error = typeof body === 'object' && body !== null && 'error' in body ? body.error : undefined;
  const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : undefined;
  if (status === 404 && code === 'model_not_found') return new BadGatewayException('OpenAI nie udostępnia skonfigurowanego modelu. Sprawdź OPENAI_EXERCISE_MODEL lub OPENAI_MODEL i dostępność modelu w API.');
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

export class ExerciseGenerator {
  constructor(private readonly input: ExerciseInputPort, private readonly source: GenerationContextPort, private readonly validator: ExerciseValidatorPort) {}
  async generate(ids: string[], resume?: ExerciseGenerationResume): Promise<GenerationResult> {
    if (!process.env.OPENAI_API_KEY) throw new BadGatewayException('Brak konfiguracji OpenAI na serwerze.');
    const model = resume?.responseId ? undefined : openAiModel(true);
    let context: Record<string, unknown> | undefined;
    let instructions = '';
    if (!resume?.responseId) {
      const { taxonomy, taxonomyHash, profile: activeProfile } = await this.source.get();
      if (activeProfile.taxonomy?.sha256 !== taxonomyHash || activeProfile.taxonomy?.schema_version !== taxonomy.schema_version) throw new ConflictException('Profil i taksonomia mają różne wersje.');
      const lexical = (await this.input.prepare(ids)).lexical_senses;
      context = {
        lexical_senses: lexical,
        taxonomy: projectTaxonomyForGeneration(taxonomy, taxonomyHash),
        competence_profile: {
          taxonomy: activeProfile.taxonomy, estimated_user_level: activeProfile.estimated_user_level,
          competencies: activeProfile.competencies,
        },
      };
      instructions = `${readFileSync(join(root, 'SKILL.md'), 'utf8')}\n\n${reference('generation_rules.md')}\n\nThe server has validated the full profile and taxonomy. Follow the strict response schema supplied in text.format as the authoritative transport format. Each exercise has exactly one answer: return answer.fragments as a list of {gap_id, word} and answer.observations as its grammar observations. For vocabulary-only exercises set primary_grammar_target to null and answer.observations to an empty array. For grammar exercises, a primary target must reflect a decision directly assessed by the answer. For absent aspect_id or case_id use null. Each prompt element is either {text} or {gap_id}. For each meaning return four slots, each with exercise or failure. Preserve the supplied lexical_sense_id. Include the full Polish sentence_pl. Do not output answer_keys or success_checks_by_answer_key; the server converts answer to those internal fields. Reusing the same valid grammar target across different sentences is permitted and preferred to leaving a slot empty, provided each sentence remains natural and the target is directly supported. Do not invent aspect_id or case_id: use null unless the selected variant explicitly contains the exact identifier. An aspect_id may belong to the selected variant or to the selected case; use a case-level aspect only with its matching case_id.`;
    }
    const url = process.env.OPENAI_RESPONSES_URL || 'https://api.openai.com/v1/responses';
    const headers = { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'content-type': 'application/json' };
    const request = async (endpoint: string, options: RequestInit, isResume = false): Promise<any> => {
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
        if (isResume && response.status === 404) throw new BackgroundResponseUnavailable('Nie można odzyskać wcześniejszego zlecenia OpenAI.');
        const code = typeof body?.error?.code === 'string' ? body.error.code : undefined;
        if (isResume && (response.status >= 500 || (response.status === 429 && (code === 'rate_limit_exceeded' || code === undefined)))) throw new BackgroundResponseRetryable('OpenAI chwilowo nie udostępnia wyniku.', retryAfterMs(response.headers.get('retry-after')));
        if (!isResume && response.status === 429 && code === 'rate_limit_exceeded') throw new BackgroundStartRateLimited(retryAfterMs(response.headers.get('retry-after')));
        console.error('[Cloze generation API failure]', { lexicalSenseIds: ids, status: response.status, code });
        throw openAiGenerationFailure(response.status, body);
      }
      return body;
    };
    const raw: { id?: string; status?: string; error?: { code?: string }; incomplete_details?: { reason?: string }; output_text?: string; output?: Array<{ content?: Array<{ type?: string; text?: string }> }> } = resume?.responseId
      ? await request(`${url}/${encodeURIComponent(resume.responseId)}`, { headers, signal: AbortSignal.timeout(30_000) }, true)
      : await request(url, {
        method: 'POST', headers,
        body: JSON.stringify({ model, instructions, input: JSON.stringify(context), max_output_tokens: 12000 + (ids.length - 1) * 5000, background: true, text: { format: { type: 'json_schema', name: 'cloze_exercise_batch', strict: true, schema: structuredExerciseSchema } } }),
        signal: AbortSignal.timeout(60_000),
      });
    if (!resume?.responseId && raw.id && resume?.onResponseId) await resume.onResponseId(raw.id);
    if (raw.status === 'queued' || raw.status === 'in_progress') {
      if (!raw.id && !resume?.responseId) throw new BadGatewayException('OpenAI nie podało identyfikatora generowania.');
      throw new BackgroundResponsePending();
    }
    if (raw.status === 'incomplete') throw new BackgroundResponseUnavailable(raw.incomplete_details?.reason === 'max_output_tokens' ? 'OpenAI przerwało generowanie po osiągnięciu limitu długości odpowiedzi.' : 'OpenAI zwróciło niepełną odpowiedź.');
    if (raw.status === 'failed' && raw.error?.code === 'rate_limit_exceeded') throw new BackgroundStartRateLimited(undefined, true);
    if (raw.status !== 'completed') throw new BackgroundResponseUnavailable(`OpenAI zakończyło generowanie stanem: ${raw.status || 'nieznany'}.`);
    console.info('[Cloze generation response]', { lexicalSenseIds: ids, status: raw.status, responseId: raw.id });
    if (raw.output?.some((item) => item.content?.some((part) => part.type === 'refusal'))) throw new BackgroundResponseUnavailable('OpenAI odmówiło wygenerowania ćwiczeń.');
    const text = raw.output_text || raw.output?.flatMap((item) => item.content || []).filter((part) => part.type === 'output_text').map((part) => part.text).join('');
    const parsed = parseJson<unknown>(text || '', null);
    // In-flight requests started before deployment still use the former transport format.
    if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as { results?: unknown }).results)) throw new BackgroundResponseUnavailable('OpenAI zwróciło niepoprawną serię ćwiczeń.');
    const entries = (parsed as { results: any[] }).results;
    const usedIds = new Set<string>();
    const failure = (position: number, reason: string) => ({ position, failure: { attempts: 0, reason } });
    const generated: GenerationResult = { results: ids.map((id) => {
      const candidates = entries.filter((entry) => entry?.lexical_sense_id === id && Array.isArray(entry.slots));
      const slots = [1, 2, 3, 4].map((position) => {
        for (const entry of candidates) for (const rawSlot of entry.slots) {
          if (rawSlot?.position !== position || !rawSlot.exercise) continue;
          const wire = decodeStructuredResult({ results: [{ lexical_sense_id: id, slots: [rawSlot] }] });
          const slot = wire?.results[0]?.slots[0] ?? (resume?.responseId ? rawSlot : undefined);
          if (!slot?.exercise) continue;
          if (Array.isArray(slot.exercise.prompt)) slot.exercise.prompt = slot.exercise.prompt.filter((part: any) => !(typeof part?.text === 'string' && part.text.length === 0));
          slot.exercise = splitMultiwordGaps(slot.exercise);
          const check = { results: [{ lexical_sense_id: id, slots: [1, 2, 3, 4].map((p) => p === position ? slot : failure(p, 'Brak ćwiczenia.')) }] };
          if (!validateResult(check) || usedIds.has(slot.exercise.exercise_id) || !this.validator.valid(slot.exercise, id, position)) continue;
          usedIds.add(slot.exercise.exercise_id);
          return slot;
        }
        const reported = candidates.flatMap((entry) => entry.slots).find((slot: any) => slot?.position === position && slot.failure && !slot.exercise);
        if (reported && validateResult({ results: [{ lexical_sense_id: id, slots: [1, 2, 3, 4].map((p) => p === position ? reported : failure(p, 'Brak ćwiczenia.')) }] })) return reported;
        return failure(position, candidates.length ? 'Wygenerowane ćwiczenie nie przeszło walidacji treści lub celu gramatycznego.' : 'OpenAI nie zwróciło ćwiczeń dla tego znaczenia.');
      });
      return { lexical_sense_id: id, slots };
    }) };
    return generated;
  }
}
