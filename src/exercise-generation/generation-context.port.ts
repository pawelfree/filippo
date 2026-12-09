import type { CompetenceProfile } from '../profile/profile.types';
export const GENERATION_CONTEXT = Symbol('GENERATION_CONTEXT');
export interface GenerationContextPort {
  get(): Promise<{ taxonomy: Record<string, any>; taxonomyHash: string; profile: CompetenceProfile }>;
}
