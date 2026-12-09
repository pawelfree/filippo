import type { BatchResult } from '../meaning-catalog/meaning.types';
export const MEANING_GENERATOR = Symbol('MEANING_GENERATOR');
export type MeaningGenerationResult = BatchResult & { validationWarnings: Array<{ recordIndex: number; lexicalItem: string; warnings: string[] }> };
export interface MeaningGeneratorPort { generate(items: string[]): Promise<MeaningGenerationResult> }
