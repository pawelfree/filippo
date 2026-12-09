import type { GenerationResult } from './exercise.types';

/** Creates exercise batches without exposing the generator implementation to its caller. */
export const EXERCISE_GENERATOR = Symbol('EXERCISE_GENERATOR');
export interface ExerciseGenerationResume {
  responseId?: string;
  onResponseId?: (responseId: string) => Promise<void>;
}
export class BackgroundResponseUnavailable extends Error { readonly status = 502; }
export interface ExerciseGeneratorPort {
  generate(ids: string[], resume?: ExerciseGenerationResume): Promise<GenerationResult>;
}
