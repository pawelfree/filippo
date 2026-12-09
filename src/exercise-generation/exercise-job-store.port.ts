import type { UnitOfWork } from '../transactions/unit-of-work';
export const EXERCISE_JOB_STORE = Symbol('EXERCISE_JOB_STORE');
export interface ExerciseJob { id: string; selectedIdsJson: string; exerciseIdsJson: string; selectedKindsJson: string; createdAt: Date }
export interface ExerciseJobStore {
  restart(): Promise<void>;
  claimNext(): Promise<ExerciseJob | null>;
  lastAttempt(senseId: string, before: Date): Promise<{ exerciseId: string; reviewedAt: Date } | null>;
  prepare(id: string, assignments: Record<string, string>, total: number): Promise<boolean>;
  commitBatch(id: string, apply: (unit: UnitOfWork) => Promise<{ assignments: Record<string, string>; failures: Record<string, string>; processed: number }>): Promise<boolean>;
  finish(id: string, failures: Record<string, string>, requested: boolean): Promise<void>;
  fail(id: string): Promise<void>;
}
