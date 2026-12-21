import type { StudyKind } from './study-selection.port';
export const STUDY_QUEUE = Symbol('STUDY_QUEUE');
export interface StudyCounts { dueCount: number; newCount: number; nextDueAt: Date | null }
export interface StudyCandidate { lexicalSenseId: string; sense: Record<string, unknown>; kind: StudyKind; presentationToken: string }
export interface StudyNext extends StudyCounts { candidate: StudyCandidate | null }
export interface StudyAnswerInput { eventId?: unknown; lexicalSenseId?: unknown; presentationToken?: unknown; rating?: unknown }
export interface StudyQueuePort {
  claimDailyGoal(eventId: unknown): Promise<{ achieved: boolean; dayKey?: string }>;
  dailySettings(): Promise<{ dailyLimit: number }>;
  setDailyLimit(value: unknown): Promise<{ dailyLimit: number }>;
  overview(): Promise<StudyCounts>;
  clozeOverview(): Promise<StudyCounts>;
  next(): Promise<StudyNext>;
  record(body: StudyAnswerInput): Promise<StudyNext & { accepted: { eventId: string; kind: StudyKind; rating: number; reviewedAt: Date } }>;
  reset(): Promise<StudyCounts>;
}
