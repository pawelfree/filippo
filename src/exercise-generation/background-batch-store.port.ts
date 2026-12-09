import type { GenerationResult } from './exercise.types';
export const BACKGROUND_BATCH_STORE = Symbol('BACKGROUND_BATCH_STORE');
export interface BackgroundBatch { id: string; lexicalSenseIdsJson: string; responseId: string | null }
export interface BackgroundBatchStore {
  unfinished(): Promise<BackgroundBatch[]>;
  pendingSenseIds(): Promise<string[]>;
  missingSenseIds(excluded: string[], limit: number): Promise<string[]>;
  create(ids: string[]): Promise<BackgroundBatch>;
  rememberResponse(id: string, responseId: string): Promise<void>;
  responseId(id: string): Promise<string | null>;
  fail(id: string, ids: string[], message: string, resumable: boolean): Promise<void>;
  save(id: string, ids: string[], result: GenerationResult): Promise<boolean>;
}
