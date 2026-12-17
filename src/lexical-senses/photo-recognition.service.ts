import { BadGatewayException, BadRequestException, Injectable } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openAiModel } from '../shared/openai-model';
import { retryAfterMs } from '../background-tasks/retry-after';

const skill = readFileSync(join(process.cwd(), '.ai/docs/recognize-words-in-images/SKILL.md'), 'utf8');
const resultSchema = { type: 'object', additionalProperties: false, required: ['items'], properties: { items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['text', 'language', 'uncertain', 'reason'], properties: { text: { type: 'string' }, language: { type: 'string', enum: ['it', 'pl', 'unknown'] }, uncertain: { type: 'boolean' }, reason: { type: 'string' } } } } } };

type Item = { text: string; language: 'it' | 'pl' | 'unknown'; uncertain: boolean; reason: string };
export class PhotoResponseRetryable extends Error { constructor(message: string, readonly retryAfterMs?: number) { super(message); } }
@Injectable()
export class PhotoRecognitionService {
  private async request(instructions: string, content: unknown[]): Promise<Item[]> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new BadGatewayException('Brak konfiguracji OpenAI na serwerze.');
    let response: Response;
    try {
      response = await fetch(process.env.OPENAI_RESPONSES_URL || 'https://api.openai.com/v1/responses', {
        method: 'POST', headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model: openAiModel(), instructions, input: [{ role: 'user', content }], text: { format: { type: 'json_schema', name: 'recognized_items', strict: true, schema: resultSchema } } }),
        signal: AbortSignal.timeout(120_000),
      });
    } catch { throw new BadGatewayException('Nie udało się połączyć z OpenAI. Spróbuj ponownie.'); }
    if (!response.ok) throw new BadGatewayException('Nie udało się rozpoznać danych przez OpenAI. Spróbuj ponownie.');
    let raw: unknown;
    try { raw = await response.json(); } catch { throw new BadGatewayException('Nie udało się odczytać odpowiedzi OpenAI.'); }
    return this.parse(raw);
  }
  private parse(raw: unknown): Item[] {
    try {
      const output = raw as any;
      if (output.status && output.status !== 'completed') throw new Error('incomplete');
      const text = output.output_text || output.output?.flatMap((entry: any) => entry.content || []).filter((entry: any) => entry.type === 'output_text').map((entry: any) => entry.text).join('');
      const result = JSON.parse(text);
      if (!Array.isArray(result.items) || result.items.length > 200 || !result.items.every((item: any) => typeof item.text === 'string' && item.text.length <= 150 && ['it', 'pl', 'unknown'].includes(item.language) && typeof item.uncertain === 'boolean' && typeof item.reason === 'string' && item.reason.length <= 1000)) throw new Error('invalid');
      return result.items;
    } catch { throw new BadGatewayException('Nie udało się odczytać odpowiedzi OpenAI.'); }
  }
  private validateImage(image: unknown): asserts image is string {
    if (typeof image !== 'string' || image.length > 7_000_000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) throw new BadRequestException('Wybierz prawidłowe zdjęcie (JPEG, PNG lub WebP).');
  }
  async start(body: { image?: unknown }): Promise<string> {
    this.validateImage(body?.image);
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new BadGatewayException('Brak konfiguracji OpenAI na serwerze.');
    let response: Response;
    try {
      response = await fetch(process.env.OPENAI_RESPONSES_URL || 'https://api.openai.com/v1/responses', {
        method: 'POST', headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model: openAiModel(), instructions: skill, background: true, store: false, input: [{ role: 'user', content: [{ type: 'input_image', image_url: body.image, detail: 'high' }] }], text: { format: { type: 'json_schema', name: 'recognized_items', strict: true, schema: resultSchema } } }),
        signal: AbortSignal.timeout(60_000),
      });
    } catch { throw new BadGatewayException('Nie udało się uruchomić rozpoznawania zdjęcia.'); }
    if (!response.ok) throw new BadGatewayException('OpenAI nie przyjęło zdjęcia do rozpoznania.');
    const raw = await response.json().catch(() => null) as any;
    if (!raw || typeof raw.id !== 'string' || !raw.id || raw.id.length > 200 || !['queued', 'in_progress', 'completed'].includes(raw.status)) throw new BadGatewayException('OpenAI nie zwróciło identyfikatora zadania.');
    return raw.id;
  }
  async poll(id: string): Promise<Item[] | null> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new BadGatewayException('Brak konfiguracji OpenAI na serwerze.');
    let response: Response;
    try { response = await fetch(`${process.env.OPENAI_RESPONSES_URL || 'https://api.openai.com/v1/responses'}/${encodeURIComponent(id)}`, { headers: { authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(30_000) }); }
    catch { throw new PhotoResponseRetryable('Nie udało się odczytać zadania OpenAI.'); }
    if (response.status === 429) {
      const body = await response.json().catch(() => null) as { error?: { code?: string } } | null;
      const code = body?.error?.code;
      if (!code || code === 'rate_limit_exceeded') throw new PhotoResponseRetryable('OpenAI chwilowo nie udostępnia wyniku.', retryAfterMs(response.headers.get('retry-after')));
      throw new BadGatewayException('Nie udało się odczytać zadania OpenAI.');
    }
    if (response.status >= 500) throw new PhotoResponseRetryable('OpenAI chwilowo nie udostępnia wyniku.', retryAfterMs(response.headers.get('retry-after')));
    if (!response.ok) throw new BadGatewayException('Nie udało się odczytać zadania OpenAI.');
    const raw = await response.json().catch(() => null) as any;
    if (raw?.status === 'queued' || raw?.status === 'in_progress') return null;
    return this.parse(raw);
  }

  recognize(body: { image?: unknown }): Promise<Item[]> {
    this.validateImage(body?.image);
    return this.request(skill, [{ type: 'input_image', image_url: body.image, detail: 'high' }]);
  }
}
