export const PROGRESS_READ_MODEL = Symbol('PROGRESS_READ_MODEL');
export interface MemoryState {
  id: string; learnerId: string; lexicalSenseId: string; dueAt: Date; stability: number; difficulty: number;
  state: string; reps: number; lapses: number; lastReviewAt: Date | null; schedulerData: string | null;
  configRevision: number | null; version: number; updatedAt: Date;
}
export interface SchedulerConfig { revision: number; modelVersion: string; overridesJson: string; createdAt: Date }
export interface ReviewSnapshot { reviewEventId: string; lexicalSenseId: string; rating: number; reviewedAt: Date; studyAttempt: { kind: string } | null }
export interface AttemptSnapshot { lexicalSenseId: string; rating: number; kind: string; reviewedAt: Date; eventId: string }
export interface ProgressReadModel {
  overview(asOf: Date): Promise<{ total: number; states: Array<{ dueAt: Date }>; reviews: ReviewSnapshot[]; reinforcements: Array<{ reviewedAt: Date }> }>;
  memory(): Promise<{ states: MemoryState[]; configurations: SchedulerConfig[] }>;
  simulation(asOf: Date, historyFrom: Date, today: string): Promise<{ states: MemoryState[]; available: Array<{ id: string }>; config: SchedulerConfig | null; reviews: Array<{ rating: number; reviewedAt: Date; studyAttempt: { kind: string } | null }>; attempts: AttemptSnapshot[] }>;
}
