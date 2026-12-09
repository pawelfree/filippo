import type { Exercise } from '../exercise-generation/exercise.types';
export const CLOZE_SESSION = Symbol('CLOZE_SESSION');
export interface ClozeSummary {
  id: string; status: string; requestedCount: number; completedCount: number; missingCount: number;
  generation: { processed: number | null; total: number }; failures: Record<string, string>; failureLabels: Record<string, string>;
}
export interface ClozeView extends ClozeSummary {
  finished: boolean;
  current: { position: number; kind: string; exerciseId: string; exercise: Omit<Exercise, 'success_checks_by_answer_key'> } | null;
}
export interface ClozeAnswerInput { eventId?: unknown; position?: unknown; responses?: unknown; rating?: unknown; mistakeCount?: unknown }
export interface ClozeSessionPort {
  createSession(count: unknown, mode?: unknown): Promise<ClozeView>;
  listSessions(): Promise<Array<ClozeSummary & { createdAt: Date }>>;
  activeSession(): Promise<{ id: string; status: string; updatedAt: Date } | null>;
  session(id: string): Promise<ClozeView>;
  retryMissing(id: string): Promise<ClozeView>;
  answer(id: string, body: ClozeAnswerInput): Promise<ClozeView & { accepted: { correct: boolean; rating: number; kind: string; sentence: string; exercise: Omit<Exercise, 'success_checks_by_answer_key'> } }>;
  resetExerciseUsage(): Promise<{ cleared: number }>;
}
