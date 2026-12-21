import type { FsrsState } from '@prisma/client';
import type { ClozeCandidate } from './study-selection.port';
export const STUDY_AVAILABILITY = Symbol('STUDY_AVAILABILITY');

export interface StudyAvailabilityPort {
  claimDailyGoal(eventId: unknown): Promise<{ achieved: boolean; dayKey?: string }>;
  readySenses(): Promise<Set<string>>;
  dailySettings(): Promise<{ dailyLimit: number }>;
  setDailyLimit(value: unknown): Promise<{ dailyLimit: number }>;
  ensureDailyPlan(now?: Date): Promise<unknown>;
  overview(now: Date): Promise<{ dueCount: number; newCount: number; totalNewCount: number; nextDueAt: Date | null }>;
  nextClozeCandidate(now: Date, mode: 'all' | 'review' | 'new', assignmentId?: string): Promise<{ existing: boolean; candidate: ClozeCandidate | null; incomplete: boolean; configModel: string | null; dueToValidate: FsrsState[] }>;
}
