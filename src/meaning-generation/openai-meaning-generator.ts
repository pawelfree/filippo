import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { openAiModel } from '../shared/openai-model';
import type { MeaningResultLogPort } from './meaning-result-log.port';
import { normalize, identity } from '../meaning-catalog/meaning-identity';
import { evidenceFailures, openAiFailure, instructions, responseFormat, validateBatch } from './openai-meaning-rules';
import type { BatchResult } from '../meaning-catalog/meaning.types';
import type { MeaningCatalogPort } from '../meaning-catalog/meaning-catalog.port';
import { retryAfterMs } from '../background-tasks/retry-after';
import { MeaningResponsePending, MeaningResponseRetryable, type MeaningGeneratorPort, type MeaningResume } from './meaning-generator.port';

export class OpenAiMeaningGenerator implements MeaningGeneratorPort {
  constructor(private readonly catalog: MeaningCatalogPort, private readonly log: MeaningResultLogPort) {}
  private async rejectGeneratedResponse(message: string, response: unknown, failures: unknown, resultId?: string): Promise<never> {
    await this.log.mark(resultId, 'rejected_validation', failures);
    console.error('[OpenAI generation rejected response]', { resultId, category: 'validation' });
    throw new BadGatewayException(message);
  }

  async generate(items: string[], resume?: MeaningResume): Promise<BatchResult & { validationWarnings: Array<{ recordIndex: number; lexicalItem: string; warnings: string[] }> }> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new BadGatewayException('Brak konfiguracji OpenAI na serwerze.');
    let existing: Record<string, unknown>[] = [];
    const model = resume?.responseId ? undefined : openAiModel();
    if (!resume?.responseId) {
      try { existing = await this.catalog.existingFor(items); }
      catch { throw new ServiceUnavailableException('Baza danych jest chwilowo niedostępna. Spróbuj ponownie.'); }
    }
    let response: Response;
    const url = process.env.OPENAI_RESPONSES_URL || 'https://api.openai.com/v1/responses';
    const headers = { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' };
    try {
      response = resume?.responseId ? await fetch(`${url}/${encodeURIComponent(resume.responseId)}`, {
        headers, signal: AbortSignal.timeout(30_000),
      }) : await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model, instructions, background: true,
          input: JSON.stringify({ items, existing_senses: existing, guidance: 'Nie powtarzaj istniejących znaczeń; zwróć nowe odczytania oraz coverage i deferred.' }),
          tools: [{ type: 'web_search' }], tool_choice: 'required', text: { format: responseFormat },
        }),
        signal: AbortSignal.timeout(60_000),
      });
    } catch (error) {
      const detail = error instanceof Error ? { name: error.name } : { name: 'UnknownError' };
      console.error('[OpenAI generation connection failure]', detail);
      if (resume?.responseId) throw new MeaningResponseRetryable('Nie udało się odczytać odpowiedzi OpenAI.');
      throw new BadGatewayException('Nie udało się połączyć z OpenAI. Spróbuj ponownie.');
    }
    if (!response.ok) {
      let body: unknown;
      try { body = await response.json(); } catch { body = undefined; }
      console.error('[OpenAI generation API failure]', { status: response.status });
      const code = typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'object' && body.error !== null && 'code' in body.error ? body.error.code : undefined;
      if (resume?.responseId && (response.status >= 500 || (response.status === 429 && (code === 'rate_limit_exceeded' || code === undefined)))) throw new MeaningResponseRetryable('OpenAI chwilowo nie udostępnia odpowiedzi.', retryAfterMs(response.headers.get('retry-after')));
      throw openAiFailure(response.status, body);
    }
    let raw: unknown;
    try { raw = await response.json(); }
    catch {
      if (resume?.responseId) throw new MeaningResponseRetryable('OpenAI zwróciło nieczytelną odpowiedź; odczyt zostanie ponowiony.');
      throw new BadGatewayException('OpenAI zwróciło nieczytelną odpowiedź.');
    }
    console.info('[OpenAI generation response]', { status: response.status });
    const output = raw as { id?: string; status?: string; output_text?: string; output?: Array<{ type?: string; status?: string; content?: Array<{ type?: string; text?: string }> }> };
    if (!output || typeof output !== 'object' || (!resume?.responseId && (typeof output.id !== 'string' || !output.id))) throw new BadGatewayException('OpenAI nie podało identyfikatora generowania.');
    if (!resume?.responseId && output.id && resume?.onResponseId) await resume.onResponseId(output.id);
    if (output.status === 'queued' || output.status === 'in_progress') {
      if (!output.id && !resume?.responseId) throw new BadGatewayException('OpenAI nie podało identyfikatora generowania.');
      throw new MeaningResponsePending();
    }
    if (output.status !== 'completed') throw new BadGatewayException(`OpenAI zakończyło generowanie stanem: ${output.status || 'nieznany'}.`);
    if (!output.output?.some((item) => item.type === 'web_search_call' && item.status === 'completed')) {
      await this.rejectGeneratedResponse('OpenAI nie potwierdziło wyszukiwania źródeł. Wynik nie został przyjęty.', raw, ['Brak zakończonego `web_search_call`.']);
    }
    const text = output.output_text || output.output?.flatMap((item) => item.content || []).filter((item) => item.type === 'output_text').map((item) => item.text).join('');
    let batch: unknown;
    try { batch = JSON.parse(text || ''); } catch { await this.rejectGeneratedResponse('OpenAI zwróciło niepoprawny JSON.', raw, ['Pole `output_text` nie jest poprawnym JSON-em.']); }
    if (!validateBatch(batch)) await this.rejectGeneratedResponse('Odpowiedź OpenAI nie spełnia kontraktu partii.', raw, validateBatch.errors || []);
    const validBatch = batch as BatchResult;
    const resultId = await this.log.record(validBatch);
    const validationWarnings = validBatch.lexical_senses.flatMap((record, index) => {
      const warnings = evidenceFailures(record);
      return warnings.length ? [{ recordIndex: index, lexicalItem: record.lexical_item_it, warnings }] : [];
    });
    const coveredInputs = new Set(validBatch.coverage.map((item) => normalize(String(item.matched_input_form_it || item.input_form_it || item.lexical_item_it || ''))));
    if (items.some((item) => !coveredInputs.has(normalize(item)))) {
      await this.rejectGeneratedResponse('Odpowiedź OpenAI nie opisuje zakresu analizy wszystkich wejść.', raw, ['Brakuje wpisu `coverage` dla co najmniej jednej pozycji wejściowej.'], resultId);
    }
    if (new Set(validBatch.lexical_senses.map(identity)).size !== validBatch.lexical_senses.length) {
      await this.rejectGeneratedResponse('OpenAI zwróciło powtórzone znaczenia.', raw, ['W odpowiedzi występuje zduplikowana tożsamość znaczenia.'], resultId);
    }
    await this.log.mark(resultId, validationWarnings.length ? 'accepted_with_warnings' : 'accepted', validationWarnings.length ? validationWarnings : undefined);
    return { ...validBatch, validationWarnings };
  }
}
