/** Read-only vocabulary count needed by the home overview. */
export const MEANING_CATALOG = Symbol('MEANING_CATALOG');
export interface MeaningCatalogPort {
  count(): Promise<number>;
}
