import { BadGatewayException, BadRequestException, Injectable } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openAiModel } from '../shared/openai-model';

const skill = readFileSync(join(process.cwd(), '.ai/docs/recognize-words-in-images/SKILL.md'), 'utf8');
const resultSchema = { type: 'object', additionalProperties: false, required: ['items'], properties: { items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['text', 'uncertain', 'reason'], properties: { text: { type: 'string' }, uncertain: { type: 'boolean' }, reason: { type: 'string' } } } } } };

type Item = { text: string; uncertain: boolean; reason: string };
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
    try {
      const output = await response.json() as any;
      if (output.status && output.status !== 'completed') throw new Error('incomplete');
      const text = output.output_text || output.output?.flatMap((entry: any) => entry.content || []).filter((entry: any) => entry.type === 'output_text').map((entry: any) => entry.text).join('');
      const result = JSON.parse(text);
      if (!Array.isArray(result.items) || result.items.length > 200 || !result.items.every((item: any) => typeof item.text === 'string' && item.text.length <= 150 && typeof item.uncertain === 'boolean' && typeof item.reason === 'string' && item.reason.length <= 1000)) throw new Error('invalid');
      return result.items;
    } catch { throw new BadGatewayException('Nie udało się odczytać odpowiedzi OpenAI. Spróbuj ponownie.'); }
  }
  recognize(body: { image?: unknown }): Promise<Item[]> {
    if (typeof body?.image !== 'string' || body.image.length > 7_000_000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(body.image)) throw new BadRequestException('Wybierz prawidłowe zdjęcie (JPEG, PNG lub WebP).');
    return this.request(skill, [{ type: 'input_image', image_url: body.image, detail: 'high' }]);
  }
  translate(body: { items?: unknown }): Promise<Item[]> {
    if (!Array.isArray(body?.items) || !body.items.length || body.items.length > 100 || !body.items.every((x: unknown) => typeof x === 'string' && x.trim().length > 0 && x.length <= 150)) throw new BadRequestException('Podaj poprawną listę słów.');
    return this.request('Prepare input for an Italian vocabulary generator. For each supplied Italian word or expression preserve it. Translate each Polish word or expression into its Italian equivalent(s); output each distinct Italian equivalent as a separate item. Do not invent meanings. If the language or translation is ambiguous, mark the item uncertain and explain briefly in Polish. Return only structured items.', [{ type: 'input_text', text: JSON.stringify(body.items) }]);
  }
}
