import type { BatchResult } from '../meaning-catalog/meaning.types';
export const MEANING_GENERATOR = Symbol('MEANING_GENERATOR');
export type MeaningGenerationResult = BatchResult & { validationWarnings: Array<{ recordIndex: number; lexicalItem: string; warnings: string[] }> };
export interface MeaningResume { responseId?: string; onResponseId?: (id: string) => Promise<void> }
export class MeaningResponsePending extends Error {}
export class MeaningResponseRetryable extends Error { constructor(message = 'Nie udało się odczytać odpowiedzi OpenAI.', readonly retryAfterMs?: number) { super(message); } }
export interface MeaningGeneratorPort { generate(items: string[], resume?: MeaningResume): Promise<MeaningGenerationResult> }
