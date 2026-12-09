export const STATISTICS_ENGINE = Symbol('STATISTICS_ENGINE');
export const SIMULATION_ENGINE = Symbol('SIMULATION_ENGINE');
export interface Ratio { success: number; total: number; rate: number | null }
export interface StatisticsOverview {
  asOf: string; timeZone: string; historyRange: string; scheduleRange: string;
  summary: { total: number; studied: number; newCount: number; dueNow: number; formalReviews: number };
  history: Array<{ day: string; again: number; hard: number; good: number; easy: number; reinforcements: number }>;
  retention: { overall: Ratio; due: Ratio; unclassified: number };
  scheduled: { overdue: number; today: number; days: Array<{ day: string; count: number }>; beyond: number };
}
export interface MemoryOverview {
  asOf: string; timeZone: string; count: number; invalidCount: number; estimatedKnown: number;
  distributions: { difficulty: Array<{ label: string; count: number }>; stability: Array<{ label: string; count: number }>; retrievability: Array<{ label: string; count: number }> };
}
export interface SimulationResult {
  asOf: string; timeZone: string; horizonDays: number; runs: number; seed: number; newPerDay: number; actualNewAvailable: number;
  assumptions: { dueReviewsCompleted: boolean; newAfterDueAtEndOfDay: boolean; reinforcementDelayMinutes: number; positiveRatingSource: string; newRatingSource: string; pendingReinforcements: number };
  sampleSizes: { formal: number; positive: number; firstNew: number }; warnings: string[];
  daily: Array<{ day: string; formalMean: number; formalP10: number; formalP90: number; newMean: number; reinforcementMean: number }>;
}
export interface StatisticsEnginePort {
  overview(history?: string, asOf?: Date, schedule?: string): Promise<StatisticsOverview>;
  memory(asOf?: Date): Promise<MemoryOverview>;
}
export interface SimulationEnginePort { simulate(body: unknown, asOf?: Date): Promise<SimulationResult> }
