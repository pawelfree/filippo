import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { EXERCISE_CATALOG, type ExerciseCatalogPort } from '../exercise-catalog/exercise-catalog.port';
import { EXERCISE_VALIDATOR, type ExerciseValidatorPort } from '../exercise-catalog/exercise-validator.port';
import { EXERCISE_GENERATOR, type ExerciseGeneratorPort } from './exercise-generator.port';
import { parseJson } from '../shared/json';
import { dayKey } from '../shared/study-day';
import type { Exercise } from './exercise.types';
import { EXERCISE_JOB_STORE, type ExerciseJobStore } from './exercise-job-store.port';

@Injectable()
export class ExerciseGenerationWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private working = false;
  constructor(@Inject(EXERCISE_JOB_STORE) private readonly jobs: ExerciseJobStore, @Inject(EXERCISE_CATALOG) private readonly exercises: ExerciseCatalogPort, @Inject(EXERCISE_GENERATOR) private readonly generator: ExerciseGeneratorPort, @Inject(EXERCISE_VALIDATOR) private readonly validator: ExerciseValidatorPort) {}
  async onModuleInit(): Promise<void> {
    await this.jobs.restart();
    this.timer = setInterval(() => { void this.runNext(); }, 30_000);
    void this.runNext();
  }
  onModuleDestroy(): void { if (this.timer) clearInterval(this.timer); }
  async runNext(): Promise<void> {
    if (this.working) return;
    this.working = true;
    let id: string | null = null;
    try {
      const job = await this.jobs.claimNext();
      if (!job) return;
      id = job.id;
      const [present, used, last] = await Promise.all([
        this.exercises.findBySenses([job.lexicalSenseId]), this.exercises.usedForSenses([job.lexicalSenseId]),
        job.kind === 'due' ? this.jobs.lastAttempt(job.lexicalSenseId, job.createdAt) : Promise.resolve(null),
      ]);
      const valid = present.filter((row) => this.validator.valid(parseJson<Exercise>(row.contentJson, {} as Exercise), job.lexicalSenseId, row.position));
      const sameDay = last && dayKey(last.reviewedAt) === dayKey(job.createdAt);
      const available = (sameDay ? valid.find((row) => row.id === last.exerciseId) : undefined)
        ?? valid.find((row) => !used.includes(row.id) && row.id !== last?.exerciseId)
        ?? valid.find((row) => row.id !== last?.exerciseId)
        ?? valid[0];
      if (available) {
        await this.jobs.complete(job.id, async () => ({ exerciseId: available.id, failures: {} }));
        return;
      }
      if (present.length) throw new Error('Zapisane ćwiczenia dla tego znaczenia są niepoprawne.');
      const batch = Math.max(0, ...present.map((row) => row.batch)) + 1;
      const generated = await this.generator.generate([job.lexicalSenseId]);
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
      });
    } catch (error) {
      if (id) await this.jobs.fail(id, error instanceof Error ? error.message : 'Nie udało się wygenerować ćwiczenia.');
      else console.error('[Cloze generation worker]', error);
    } finally { this.working = false; }
  }
}
