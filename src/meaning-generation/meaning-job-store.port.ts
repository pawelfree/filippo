import type { UnitOfWork } from '../transactions/unit-of-work';
import type { MeaningGenerationResult } from './meaning-generator.port';
export const MEANING_JOB_STORE = Symbol('MEANING_JOB_STORE');
export interface MeaningProposal { id: string; jobId: string; senseJson: string; validationWarningsJson: string | null }
export interface MeaningJobStore {
  create(items: string[]): Promise<{ id: string; status: string }>;
  list(): Promise<Array<Record<string, unknown>>>;
  retry(id: string): Promise<{ id: string; status: string }>;
  claimNext(id?: string): Promise<{ id: string; items: string[]; responseId: string | null; token: string } | null>;
  rememberResponse(id: string, token: string, responseId: string): Promise<void>;
  defer(id: string, token: string, delayMs?: number): Promise<void>;
  finish(id: string, result: MeaningGenerationResult, token: string): Promise<void>;
  fail(id: string, message: string, token: string): Promise<void>;
  proposals(): Promise<MeaningProposal[]>;
  proposal(unit: UnitOfWork, id: string): Promise<MeaningProposal | null>;
  deleteProposal(unit: UnitOfWork, id: string): Promise<void>;
  reject(id: string): Promise<void>;
}
