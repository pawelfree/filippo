import type { UnitOfWork } from '../transactions/unit-of-work';
import type { SenseRecord } from './meaning.types';
export const MEANING_CATALOG = Symbol('MEANING_CATALOG');
export interface StudyMeaning { id: string; lexicalItem: string; definition: string; detailsJson: string | null; language: string }
export interface MeaningCatalogPort {
  studyMeanings(ids: string[], unit?: UnitOfWork): Promise<StudyMeaning[]>;
  nextNewMeaning(scheduledIds: string[], excluded: string[], unit?: UnitOfWork): Promise<StudyMeaning | null>;
  newMeaningIds(scheduledIds: string[], eligibleIds: string[] | null, limit: number): Promise<string[]>;
  count(unit?: UnitOfWork): Promise<number>;
  existingFor(items: string[]): Promise<Array<Record<string, unknown>>>;
  findInputs(items: string[]): Promise<Array<Array<Record<string, unknown>>>>;
  matchesFor(proposals: SenseRecord[]): Promise<Array<Array<Record<string, unknown>>>>;
  proposalValidationError(record: unknown): string | null;
  saveProposal(unit: UnitOfWork, record: SenseRecord, confirmedDistinct: boolean): Promise<Record<string, unknown>>;
  list(page?: string, search?: string): Promise<{ items: Array<Record<string, unknown>>; page: number; pageSize: number; total: number; totalPages: number }>;
  update(id: string, body: { definition_it?: unknown; definition_pl?: unknown }): Promise<Record<string, unknown>>;
  remove(id: string): Promise<{ id: string }>;
}
