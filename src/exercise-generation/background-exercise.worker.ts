import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { EXERCISE_GENERATOR, BackgroundResponseUnavailable, type ExerciseGeneratorPort } from './exercise-generator.port';
import { BACKGROUND_BATCH_STORE, type BackgroundBatchStore, type BackgroundBatch } from './background-batch-store.port';
import { EXERCISE_INPUT, type ExerciseInputPort } from '../exercise-generation-input/exercise-input.port';
import { parseJson } from '../shared/json';

const cycleInterval = 30 * 60 * 1000;
const batchSize = 10;
@Injectable()
export class BackgroundExerciseWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private running = false;
  private stopping = false;
  constructor(@Inject(BACKGROUND_BATCH_STORE) private readonly batches: BackgroundBatchStore,
    @Inject(EXERCISE_GENERATOR) private readonly generator: ExerciseGeneratorPort,
    @Inject(EXERCISE_INPUT) private readonly input: ExerciseInputPort) {}

  onModuleInit() {
    if (process.env.FILIPPO_DISABLE_BACKGROUND_GENERATION === '1') return;
    void this.runCycle();
    this.timer = setInterval(() => { void this.runCycle(); }, cycleInterval);
  }
  onModuleDestroy() { this.stopping = true; if (this.timer) clearInterval(this.timer); }

  async runCycle() {
    if (this.running || this.stopping) return;
    this.running = true;
    const attempted = new Set<string>();
    try {
      for (const batch of await this.batches.unfinished()) {
        if (this.stopping) return;
        const ids = parseJson<string[]>(batch.lexicalSenseIdsJson, []);
        if (!batch.responseId) {
          await this.fail(batch.id, ids, 'Przerwano przed zapisaniem identyfikatora odpowiedzi OpenAI.');
          continue;
        }
        const result = await this.process(batch, ids);
        if (result !== 'unavailable') ids.forEach((id) => attempted.add(id));
      }
      while (!this.stopping) {
        const excluded = [...new Set([...attempted, ...await this.batches.pendingSenseIds()])];
        const ids = await this.batches.missingSenseIds(excluded, batchSize);
        if (!ids.length) break;
        ids.forEach((id) => attempted.add(id));
        const valid: string[] = [];
        for (const id of ids) {
          try { await this.input.prepare([id]); valid.push(id); }
          catch (error) {
            const batch = await this.batches.create([id]);
            await this.fail(batch.id, [id], error instanceof Error ? error.message : 'Nieprawidłowe dane znaczenia.');
          }
        }
        if (valid.length && !this.stopping) await this.process(await this.batches.create(valid), valid);
      }
    } catch (error) {
      console.error('[Background exercise cycle]', error instanceof Error ? error.message : 'Błąd generowania ćwiczeń.');
    } finally { this.running = false; }
  }

  private async process(batch: BackgroundBatch, ids: string[]): Promise<'done' | 'unavailable'> {
    try {
      const result = await this.generator.generate(ids, {
        responseId: batch.responseId ?? undefined,
        onResponseId: (responseId) => this.batches.rememberResponse(batch.id, responseId),
      });
      if (this.stopping) return 'done';
      if (await this.batches.save(batch.id, ids, result)) console.error('[Background exercise generation] Nie wszystkie ćwiczenia zostały wygenerowane.');
      return 'done';
    } catch (error) {
      if (this.stopping) return 'done';
      const message = error instanceof Error ? error.message : 'Nie udało się wygenerować ćwiczeń.';
      if (error instanceof BackgroundResponseUnavailable) { await this.fail(batch.id, ids, message); return 'unavailable'; }
      await this.fail(batch.id, ids, message, !!await this.batches.responseId(batch.id));
      return 'done';
    }
  }
  private async fail(id: string, ids: string[], message: string, resumable = false) {
    console.error('[Background exercise generation]', message);
    await this.batches.fail(id, ids, message, resumable);
  }
}
