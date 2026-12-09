import type { UnitOfWork } from '../transactions/unit-of-work';
export const EXERCISE_JOB_STORE = Symbol('EXERCISE_JOB_STORE');
export interface ExerciseJob { id: string; assignmentId: string; lexicalSenseId: string; kind: string; createdAt: Date }
export interface ExerciseJobStore {
  restart(): Promise<void>;
  claimNext(): Promise<ExerciseJob | null>;
  lastAttempt(senseId: string, before: Date): Promise<{ exerciseId: string; reviewedAt: Date } | null>;
  complete(id: string, apply: (unit: UnitOfWork) => Promise<{ exerciseId: string | null; failures: Record<string, string> }>): Promise<boolean>;
  fail(id: string, message: string): Promise<void>;
}
