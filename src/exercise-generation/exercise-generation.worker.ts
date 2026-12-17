import { BadGatewayException, Inject, Injectable } from '@nestjs/common';
import { EXERCISE_CATALOG, type ExerciseCatalogPort } from '../exercise-catalog/exercise-catalog.port';
import { EXERCISE_VALIDATOR, type ExerciseValidatorPort } from '../exercise-catalog/exercise-validator.port';
import { EXERCISE_GENERATOR, BackgroundResponsePending, BackgroundResponseRetryable, BackgroundResponseUnavailable, type ExerciseGeneratorPort } from './exercise-generator.port';
import { parseJson } from '../shared/json';
import type { Exercise } from './exercise.types';
import { EXERCISE_JOB_STORE, type ExerciseJobStore } from './exercise-job-store.port';

@Injectable()
export class ExerciseGenerationWorker  {
  private working = false;
  constructor(@Inject(EXERCISE_JOB_STORE) private readonly jobs: ExerciseJobStore, @Inject(EXERCISE_CATALOG) private readonly exercises: ExerciseCatalogPort, @Inject(EXERCISE_GENERATOR) private readonly generator: ExerciseGeneratorPort, @Inject(EXERCISE_VALIDATOR) private readonly validator: ExerciseValidatorPort) {}
  async runNext(targetId?: string): Promise<void> {
    if (this.working) return;
    this.working = true;
    let id: string | null = null;
    let token: string | undefined;
    let responseId: string | undefined;
    try {
      const job = await this.jobs.claimNext(targetId);
      if (!job) return;
      id = job.id;
      token = job.token;
      responseId = job.responseId || undefined;
      const [present, used] = await Promise.all([
        this.exercises.findBySenses([job.lexicalSenseId]), this.exercises.usedForSenses([job.lexicalSenseId]),
      ]);
      const valid = present.filter((row) => this.validator.valid(parseJson<Exercise>(row.contentJson, {} as Exercise), job.lexicalSenseId, row.position));
      // Historical jobs must not revive an already used exercise after its cycle.
      // The background worker fills an exhausted pool independently.
      const available = valid.find((row) => !used.includes(row.id));
      if (available) {
        await this.jobs.complete(job.id, async () => ({ exerciseId: available.id, failures: {} }), token);
        return;
      }
      if (present.length) throw new Error('Brak niewykorzystanego ćwiczenia; trwa przygotowanie kolejnych.');
      const batch = Math.max(0, ...present.map((row) => row.batch)) + 1;
      const generated = await this.generator.generate([job.lexicalSenseId], token ? { responseId, onResponseId: async value => { await this.jobs.rememberResponse(job.id, token!, value); responseId = value; } } : undefined);
      await this.jobs.complete(job.id, async (unit) => {
        const latest = await this.exercises.findBySenses([job.lexicalSenseId], unit);
        const knownIds = new Set(present.map((row) => row.id));
        const added = latest.find((row) => !knownIds.has(row.id) && this.validator.valid(parseJson<Exercise>(row.contentJson, {} as Exercise), job.lexicalSenseId, row.position));
        if (added) return { exerciseId: added.id, failures: {} };
        let exerciseId: string | null = null;
        const failures: Record<string, string> = {};
        for (const slot of generated.results[0].slots) {
          if (slot.exercise && this.validator.valid(slot.exercise, job.lexicalSenseId, slot.position)) {
            const row = await this.exercises.save(unit, job.lexicalSenseId, batch, slot.position, slot.exercise);
            exerciseId ??= row.id;
          } else failures[`${job.lexicalSenseId}:${batch}:${slot.position}`] = slot.failure?.reason || 'Nie udało się wygenerować poprawnego ćwiczenia.';
        }
        return { exerciseId, failures };
      }, token);
    } catch (error) {
      if (id && token && (error instanceof BackgroundResponsePending || error instanceof BackgroundResponseRetryable || (responseId && error instanceof BadGatewayException && !(error instanceof BackgroundResponseUnavailable)))) await this.jobs.defer(id, token, error instanceof BackgroundResponseRetryable ? error.retryAfterMs : undefined);
      else if (id) await this.jobs.fail(id, error instanceof Error ? error.message : 'Nie udało się wygenerować ćwiczenia.', token);
      else console.error('[Cloze generation worker]', error);
    } finally { this.working = false; }
  }
}
