import type { UnitOfWork } from '../transactions/unit-of-work';
export const EXERCISE_JOB_STORE = Symbol('EXERCISE_JOB_STORE');
export interface ExerciseJob { id: string; assignmentId: string; lexicalSenseId: string; kind: string; createdAt: Date; token?: string; responseId?: string | null }
export interface ExerciseJobStore {
  claimNext(id?: string): Promise<ExerciseJob | null>;
  rememberResponse(id: string, token: string, responseId: string): Promise<void>;
  defer(id: string, token: string, delayMs?: number): Promise<void>;
  lastAttempt(senseId: string, before: Date): Promise<{ exerciseId: string; reviewedAt: Date } | null>;
  complete(id: string, apply: (unit: UnitOfWork) => Promise<{ exerciseId: string | null; failures: Record<string, string> }>, token?: string): Promise<boolean>;
  fail(id: string, message: string, token?: string): Promise<void>;
}
