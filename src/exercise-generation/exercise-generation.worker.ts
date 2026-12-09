import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { EXERCISE_CATALOG, type ExerciseCatalogPort } from '../exercise-catalog/exercise-catalog.port';
import { parseJson } from '../shared/json';
import { EXERCISE_VALIDATOR, type ExerciseValidatorPort } from '../exercise-catalog/exercise-validator.port';
import { EXERCISE_GENERATOR, type ExerciseGeneratorPort } from './exercise-generator.port';
import type { Exercise, GenerationResult } from './exercise.types';
import { EXERCISE_JOB_STORE, type ExerciseJobStore } from './exercise-job-store.port';
import { dayKey } from '../shared/study-day';

@Injectable()
export class ExerciseGenerationWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private working = false;
  constructor(@Inject(EXERCISE_JOB_STORE) private readonly jobs: ExerciseJobStore, @Inject(EXERCISE_CATALOG) private readonly exercises: ExerciseCatalogPort, @Inject(EXERCISE_GENERATOR) private readonly generator: ExerciseGeneratorPort, @Inject(EXERCISE_VALIDATOR) private readonly validator: ExerciseValidatorPort) {}
  async onModuleInit(): Promise<void> {
    // A crash must not restart an already-running model attempt with a fresh budget.
    await this.jobs.restart();
    this.timer = setInterval(() => { void this.runNext(); }, 1000);
    void this.runNext();
  }
  onModuleDestroy(): void { if (this.timer) clearInterval(this.timer); }

  async runNext(): Promise<void> {
    if (this.working) return;
    this.working = true;
    let runningId: string | null = null;
    try {
      const queued = await this.jobs.claimNext();
      if (!queued) return;
      runningId = queued.id;
      const ids = [...new Set(parseJson<string[]>(queued.selectedIdsJson, []))];
      const assignments = parseJson<Record<string, string>>(queued.exerciseIdsJson, {});
      const kinds = parseJson<Record<string, string>>(queued.selectedKindsJson, {});
      const failures: Record<string, string> = {};
      const missing: Array<{ id: string; batch: number }> = [];
      for (const id of ids) {
        if (assignments[id]) continue;
        const present = await this.exercises.findBySenses([id]);
        const used = await this.exercises.usedForSenses([id]);
        const usedIds = new Set(used);
        const last = kinds[id] === 'due' ? await this.jobs.lastAttempt(id, queued.createdAt) : null;
        const blockedLatest = last && dayKey(last.reviewedAt) !== dayKey(queued.createdAt) ? last.exerciseId : null;
        const available = present.find((row) => !usedIds.has(row.id) && row.id !== blockedLatest && this.validator.valid(parseJson<Exercise>(row.contentJson, {} as Exercise), id, row.position));
        if (available) assignments[id] = available.id;
        else missing.push({ id, batch: Math.max(0, ...present.map((row) => row.batch)) + 1 });
      }
      const prepared = await this.jobs.prepare(queued.id, assignments, missing.length);
      if (!prepared) return;
      for (let offset = 0; offset < missing.length; offset += 5) {
        const group = missing.slice(offset, offset + 5);
        let generated: GenerationResult | undefined;
        try {
          generated = await this.generator.generate(group.map((item) => item.id));
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Nie udało się wygenerować ćwiczeń.';
          for (const { id, batch } of group) for (const position of [1, 2, 3, 4]) failures[`${id}:${batch}:${position}`] = message;
        }
        const active = await this.jobs.commitBatch(queued.id, async (unit) => {
          const results = new Map(generated?.results.map((result) => [result.lexical_sense_id, result]) ?? []);
          for (const { id, batch } of group) {
            for (const slot of results.get(id)?.slots ?? []) {
              if (slot.exercise) {
                const row = await this.exercises.save(unit, id, batch, slot.position, slot.exercise);
                if (!assignments[id]) assignments[id] = row.id;
              } else failures[`${id}:${batch}:${slot.position}`] = slot.failure?.reason || 'Nie udało się wygenerować ćwiczenia.';
            }
          }
          return { failures, assignments, processed: group.length };
        });
        if (!active) return;
      }
      await this.jobs.finish(queued.id, failures, missing.length > 0);
    } catch (error) {
      console.error('[Cloze generation worker]', error);
      if (runningId) {
        try { await this.jobs.fail(runningId); }
        catch (saveError) { console.error('[Cloze generation failure state]', saveError); }
      }
    }
    finally { this.working = false; }
  }

}
