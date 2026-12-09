import type { Exercise } from '../exercise-generation/exercise.types';
export const EXERCISE_VALIDATOR = Symbol('EXERCISE_VALIDATOR');
export interface ExerciseValidatorPort { valid(exercise: Exercise, id: string, position: number): boolean }
