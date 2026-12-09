import type { Prisma, PrismaClient } from '@prisma/client';
import type { CompetenceProfile } from './profile.types';

type Observation = { eventId: string; taxonomyNodeId: string; outcome: 'correct' | 'incorrect'; weight: number; mistakeCount: number; observedAt: string };

export async function readGrammarProfile(db: Pick<PrismaClient, '$queryRaw'>, base: CompetenceProfile): Promise<CompetenceProfile> {
  const observations = await db.$queryRaw<Observation[]>`SELECT * FROM "GrammarObservation" ORDER BY "observedAt", "eventId"`;
  const profile = structuredClone(base);
  const byId = new Map(profile.competencies.map((c) => [c.taxonomy_node_id, c]));
  const model = profile.bayesian_model;
  for (const observation of observations) {
    const c = byId.get(observation.taxonomyNodeId);
    if (!c) throw new Error(`Nieznany wariant gramatyczny: ${observation.taxonomyNodeId}`);
    const before = c.mastery;
    if (observation.outcome === 'correct') c.alpha += observation.weight; else c.beta += observation.weight;
    c.mastery = c.alpha / (c.alpha + c.beta);
    const n = c.alpha + c.beta - model.prior_alpha - model.prior_beta;
    c.confidence = n / (n + model.confidence_scale);
    c.trend_state.previous_mastery = before;
    c.trend_state.smoothed_delta = model.trend_ema_factor * (c.mastery - before) + (1 - model.trend_ema_factor) * c.trend_state.smoothed_delta;
    c.trend_state.assessable_updates++;
    c.trend = n < model.trend_min_effective_n ? 'insufficient_data' : c.trend_state.smoothed_delta > model.trend_threshold ? 'improving' : c.trend_state.smoothed_delta < -model.trend_threshold ? 'declining' : 'stable';
    c.exposure.tasks_shown++; c.exposure.tasks_attempted++;
    c.exposure.last_shown_at = observation.observedAt;
    if (!c.exposure.task_types_seen.includes('fill_blank')) c.exposure.task_types_seen.push('fill_blank');
    c.performance.first_attempts++; if (observation.outcome === 'correct') c.performance.first_attempt_correct++;
    c.performance.last_attempt_at = observation.observedAt;
    c.assessment = { assessed_at: observation.observedAt, source: 'practice', method: 'automatic', evidence_count: c.assessment.evidence_count + 1, evidence_window_start: c.assessment.evidence_window_start ?? observation.observedAt, evidence_window_end: observation.observedAt, algorithm_version: 'grammar-profile-update/1.0.0' };
    profile.updated_at = observation.observedAt;
  }
  return profile;
}

export async function recordGrammarObservation(tx: Prisma.TransactionClient, input: { eventId: string; taxonomyNodeId: string; correct: boolean; mistakeCount: number; observedAt: Date }): Promise<void> {
  const positive = input.correct && input.mistakeCount === 0;
  const outcome = positive ? 'correct' : 'incorrect';
  const weight = input.correct && input.mistakeCount === 1 ? 0.5 : 1;
  await tx.$executeRaw`INSERT INTO "GrammarObservation" ("eventId", "taxonomyNodeId", "outcome", "weight", "mistakeCount", "observedAt") VALUES (${input.eventId}, ${input.taxonomyNodeId}, ${outcome}, ${weight}, ${input.mistakeCount}, ${input.observedAt.toISOString()})`;
}
