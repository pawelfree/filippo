import type { GenerationResult } from './exercise.types';

/** Creates exercise batches without exposing the generator implementation to its caller. */
export const EXERCISE_GENERATOR = Symbol('EXERCISE_GENERATOR');
export interface ExerciseGenerationResume {
  responseId?: string;
  onResponseId?: (responseId: string) => Promise<void>;
}
export class BackgroundResponseUnavailable extends Error { readonly status = 502; }
export class BackgroundResponsePending extends Error {}
export class BackgroundResponseRetryable extends Error { constructor(message: string, readonly retryAfterMs?: number) { super(message); } }
export class BackgroundStartRateLimited extends Error { constructor(readonly retryAfterMs?: number, readonly terminalResponse = false) { super('OpenAI chwilowo ogranicza liczbę żądań.'); } }
export interface ExerciseGeneratorPort {
  generate(ids: string[], resume?: ExerciseGenerationResume): Promise<GenerationResult>;
}
