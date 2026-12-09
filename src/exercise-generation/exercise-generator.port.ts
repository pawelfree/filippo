import type { GenerationResult } from './exercise.types';

/** Creates exercise batches without exposing the generator implementation to its caller. */
export const EXERCISE_GENERATOR = Symbol('EXERCISE_GENERATOR');
export interface ExerciseGeneratorPort {
  generate(ids: string[]): Promise<GenerationResult>;
}
