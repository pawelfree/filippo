export const STUDY_OVERVIEW = Symbol('STUDY_OVERVIEW');
export interface StudyOverviewPort {
  overview(): Promise<{ dueCount: number; newCount: number; totalNewCount: number; nextDueAt: Date | null }>;
}
