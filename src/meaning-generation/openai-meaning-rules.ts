import { BadGatewayException, HttpException, HttpStatus, UnauthorizedException } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import Ajv2020 from 'ajv/dist/2020';
import type { SenseRecord, BatchResult } from '../meaning-catalog/meaning.types';
const skillRoot = join(process.cwd(), '.ai/docs/create-lexical-senses');
const readSkill = (path: string): string => readFileSync(join(skillRoot, path), 'utf8');
export const responseFormat = JSON.parse(readSkill('references/openai.response.format.json')) as { schema: object; strict: boolean };
export const instructions = `${readSkill('SKILL.md')}\n\n${readSkill('references/creation.rules.md')}`;
export const validateBatch = new Ajv2020({ allErrors: true, strict: false }).compile<BatchResult>(responseFormat.schema);
export function openAiFailure(status: number, body: unknown): Error {
  const code = typeof body === 'object' && body !== null && 'error' in body
    && typeof body.error === 'object' && body.error !== null && 'code' in body.error
    && typeof body.error.code === 'string' ? body.error.code : undefined;
  if (status === 404 && code === 'model_not_found') return new BadGatewayException('OpenAI nie udostępnia skonfigurowanego modelu. Sprawdź OPENAI_MODEL i dostępność modelu w API.');
  if (status === 401) return new UnauthorizedException('OpenAI odrzuciło klucz API. Sprawdź, czy serwer używa aktywnej wartości OPENAI_API_KEY.');
  if (status === 429) {
    const messages: Record<string, string> = {
      credit_balance_exhausted: 'Wyczerpano środki API. Dodaj kredyty w ustawieniach rozliczeń OpenAI.',
      organization_spend_limit_exceeded: 'Osiągnięto twardy limit wydatków organizacji OpenAI. Zmień go w ustawieniach organizacji.',
      project_spend_limit_exceeded: 'Osiągnięto twardy limit wydatków projektu OpenAI. Zmień go w ustawieniach projektu.',
      organization_usage_limit_exceeded: 'Osiągnięto miesięczny limit użycia organizacji OpenAI.',
      rate_limit_exceeded: 'OpenAI chwilowo ogranicza liczbę żądań. Poczekaj i spróbuj ponownie.',
    };
    return new HttpException(messages[code || ''] || 'OpenAI odrzuciło żądanie z powodu limitu. Sprawdź kredyty oraz limity wydatków projektu.', HttpStatus.TOO_MANY_REQUESTS);
  }
  return new BadGatewayException(`OpenAI zwróciło błąd (${status}). Spróbuj ponownie.`);
}

export const missingSourceUrlWarning = 'Źródło słownikowe, korpusowe lub leksykalne nie ma adresu HTTP(S).';

function hasHttpUrl(locator: string): boolean {
  const candidates = locator.match(/(?<![\p{L}\p{N}+.-])https?:\/\/[^\s<>"'`]+/giu) || [];
  return candidates.some((candidate) => {
    try {
      const url = new URL(candidate.replace(/[)\],.;!?]+$/u, ''));
      return (url.protocol === 'http:' || url.protocol === 'https:') && !!url.hostname;
    } catch { return false; }
  });
}

export function hasMissingSourceUrl(record: SenseRecord): boolean {
  return Object.values(record.evidence).some((entry) =>
    ['dictionary', 'corpus', 'lexical_database'].includes(entry.source_type) && (typeof entry.locator !== 'string' || !hasHttpUrl(entry.locator)));
}

export function evidenceFailures(record: SenseRecord): string[] {
  const evidence = Object.values(record.evidence);
  const supports = (claim: string): boolean => evidence.some((entry) => entry.supports.includes(claim));
  const failures: string[] = [];
  if (!supports('meaning')) failures.push('Brak dowodu oznaczonego `meaning`.');
  if (!supports('part_of_speech')) failures.push('Brak dowodu oznaczonego `part_of_speech`.');
  if (record.usage.register !== 'unknown' && !supports('register')) failures.push('Brak dowodu oznaczonego `register`.');
  if (record.usage.patterns_it.length > 0 && !supports('pattern')) failures.push('Brak dowodu oznaczonego `pattern`.');
  if (record.usage.constraints_pl.length > 0 && !supports('constraint')) failures.push('Brak dowodu oznaczonego `constraint`.');
  if (record.examples.some((example) => example.origin === 'attested' && (!example.evidence_id || !record.evidence[example.evidence_id]?.supports.includes('example')))) failures.push('Przykład poświadczony nie wskazuje dowodu oznaczonego `example`.');
  if (hasMissingSourceUrl(record)) failures.push(missingSourceUrlWarning);
  return failures;
}

