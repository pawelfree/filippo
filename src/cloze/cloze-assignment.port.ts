import type { Exercise } from '../exercise-generation/exercise.types';
export const CLOZE_ASSIGNMENT = Symbol('CLOZE_ASSIGNMENT');
export interface ClozeView {
  id: string; status: string;
  generation: { processed: number | null; total: number }; failures: Record<string, string>; failureLabels: Record<string, string>;
  finished: boolean; current: { kind: string; exerciseId: string; lexicalItem: string; meaningPl: string | null; glossesPl: string[]; exercise: Omit<Exercise, 'success_checks_by_answer_key'> } | null;
}
export interface ClozeAnswerInput { eventId?: unknown; responses?: unknown; rating?: unknown; mistakeCount?: unknown; advance?: unknown; advanceMode?: unknown }
export interface ClozeAssignmentPort {
  create(mode?: unknown): Promise<ClozeView>;
  active(): Promise<{ id: string; status: string; kind?: string; updatedAt: Date } | null>;
  get(id: string): Promise<ClozeView>;
  retry(id: string): Promise<ClozeView>;
  generationJobs(): Promise<unknown[]>;
  startBackgroundGeneration(): Promise<{ queued: true }>;
  backgroundErrors(): Promise<Array<{ id: string }>>;
  answer(id: string, body: ClozeAnswerInput): Promise<ClozeView & { accepted: { correct: boolean; rating: number; kind: string; sentence: string; exercise: Omit<Exercise, 'success_checks_by_answer_key'> }; next?: ClozeView | null }>;
  resetExerciseUsage(): Promise<{ cleared: number }>;
}
