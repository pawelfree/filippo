import type { CompetenceProfile } from './profile.types';
export const GRAMMAR_PROFILE = Symbol('GRAMMAR_PROFILE');
export interface GrammarProfilePort { getProfile(): Promise<CompetenceProfile>; baseline(): CompetenceProfile }
