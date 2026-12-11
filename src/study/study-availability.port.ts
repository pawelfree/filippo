import type { FsrsState } from '@prisma/client';
import type { ClozeCandidate } from './study-selection.port';
export const STUDY_AVAILABILITY = Symbol('STUDY_AVAILABILITY');

export interface StudyAvailabilityPort {
  readySenses(): Promise<Set<string>>;
  overview(now: Date): Promise<{ dueCount: number; newCount: number; nextDueAt: Date | null }>;
  nextClozeCandidate(now: Date, mode: 'all' | 'review' | 'new', assignmentId?: string): Promise<{ existing: boolean; candidate: ClozeCandidate | null; incomplete: boolean; configModel: string | null; dueToValidate: FsrsState[] }>;
}
