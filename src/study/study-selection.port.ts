export const STUDY_SELECTION = Symbol('STUDY_SELECTION');
export type StudyKind = 'due' | 'new';
export interface ClozeCandidate {
  lexicalSenseId: string; lexicalItem: string; kind: StudyKind; detailsJson: string | null;
  exercises: Array<{ id: string; lexicalSenseId: string; batch: number; position: number; contentJson: string }>;
  used: string[]; last: { exerciseId: string; reviewedAt: Date; successfulDays: number } | null; reviewSnapshot: string[];
}
export interface StudySelectionPort {
  ensureDailyPlan(now?: Date): Promise<unknown>;
  selectForCloze(limit: number, selection?: 'all' | 'review' | 'new', preferReady?: boolean): Promise<Array<{ lexicalSenseId: string; kind: StudyKind }>>;
  nextClozeCandidate(selection: 'all' | 'review' | 'new', at: Date, assignmentId?: string): Promise<{ existing: boolean; candidate: ClozeCandidate | null }>;
}
