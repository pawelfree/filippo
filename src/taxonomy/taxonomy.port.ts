import type { Taxonomy } from './taxonomy.types';
export const GRAMMAR_TAXONOMY = Symbol('GRAMMAR_TAXONOMY');
export interface GrammarTaxonomyPort { getAll(): Taxonomy; contentHash(): string }
