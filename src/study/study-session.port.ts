import type { StudyKind } from './study-selection.port';
export const STUDY_SESSION = Symbol('STUDY_SESSION');
export interface StudyCounts { dueCount: number; reinforcementCount: number; newCount: number; nextDueAt: Date | null }
export interface StudyCandidate { lexicalSenseId: string; sense: Record<string, unknown>; kind: StudyKind; presentationToken: string }
export interface StudyNext extends StudyCounts { candidate: StudyCandidate | null }
export interface StudyAnswerInput { eventId?: unknown; lexicalSenseId?: unknown; presentationToken?: unknown; rating?: unknown }
export interface StudySessionPort {
  overview(): Promise<StudyCounts>;
  next(): Promise<StudyNext>;
  record(body: StudyAnswerInput): Promise<StudyNext & { accepted: { eventId: string; kind: StudyKind; rating: number; reviewedAt: Date } }>;
  reset(): Promise<StudyCounts>;
}
