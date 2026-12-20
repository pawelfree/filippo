import type { UnitOfWork } from '../transactions/unit-of-work';
import type { Exercise } from '../exercise-generation/exercise.types';
export const EXERCISE_CATALOG = Symbol('EXERCISE_CATALOG');
export interface ExerciseRecord { id: string; lexicalSenseId: string; batch: number; position: number; contentJson: string }
export interface ExerciseCatalogPort {
  all(unit?: UnitOfWork): Promise<ExerciseRecord[]>;
  findBySenses(ids: string[], unit?: UnitOfWork): Promise<ExerciseRecord[]>;
  findVerifiedBySenses(ids: string[], unit?: UnitOfWork): Promise<ExerciseRecord[]>;
  usedForSenses(ids: string[]): Promise<string[]>;
  findById(unit: UnitOfWork, id: string): Promise<ExerciseRecord | null>;
  save(unit: UnitOfWork, senseId: string, batch: number, position: number, exercise: Exercise): Promise<ExerciseRecord>;
  markUsed(unit: UnitOfWork, id: string, at: Date): Promise<void>;
  resetUsage(unit?: UnitOfWork): Promise<number>;
}
