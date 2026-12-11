import type { UnitOfWork } from '../transactions/unit-of-work';
export const GRAMMAR_OBSERVATIONS = Symbol('GRAMMAR_OBSERVATIONS');
export interface GrammarObservationsPort {
  mistakeCount(unit: UnitOfWork, eventId: string): Promise<number | null>;
  record(unit: UnitOfWork, input: { eventId: string; taxonomyNodeId: string; correct: boolean; mistakeCount: number; observedAt: Date }): Promise<void>;
  prepare(input: { eventId: string; taxonomyNodeId: string; correct: boolean; mistakeCount: number; observedAt: Date }): { eventId: string; taxonomyNodeId: string; outcome: string; weight: number; mistakeCount: number; observedAt: string };
}
