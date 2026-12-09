export const STUDY_OVERVIEW = Symbol('STUDY_OVERVIEW');
export interface StudyOverviewPort {
  overview(): Promise<{ dueCount: number; reinforcementCount: number; newCount: number; nextDueAt: Date | null }>;
}
