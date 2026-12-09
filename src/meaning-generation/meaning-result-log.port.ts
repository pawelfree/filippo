import type { BatchResult } from '../meaning-catalog/meaning.types';
export const MEANING_RESULT_LOG = Symbol('MEANING_RESULT_LOG');
export interface MeaningResultLogPort {
  record(result: BatchResult): Promise<string | undefined>;
  mark(id: string | undefined, outcome: string, validation?: unknown): Promise<void>;
}
