import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { MEANING_JOB_STORE, type MeaningJobStore } from './meaning-job-store.port';
import { MEANING_GENERATOR, type MeaningGeneratorPort } from './meaning-generator.port';

@Injectable()
export class MeaningGenerationWorker implements OnModuleInit, OnModuleDestroy {
  private workerTimer?: NodeJS.Timeout;
  private working = false;
  constructor(@Inject(MEANING_JOB_STORE) private readonly jobs: MeaningJobStore, @Inject(MEANING_GENERATOR) private readonly generator: MeaningGeneratorPort) {}
  async onModuleInit(): Promise<void> {
    try { await this.jobs.restart(); } catch { /* database may be unavailable at bootstrap */ }
    this.workerTimer = setInterval(() => { void this.runNextJob(); }, 500);
    void this.runNextJob();
  }

  onModuleDestroy(): void { if (this.workerTimer) clearInterval(this.workerTimer); }

  private async runNextJob(): Promise<void> {
    if (this.working) return;
    this.working = true;
    try {
      const queued = await this.jobs.claimNext();
      if (!queued) return;
      const items = queued.items;
      try {
        const batch = await this.generator.generate(items);
        await this.jobs.finish(queued.id, batch);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Nie udało się wygenerować propozycji.';
        await this.jobs.fail(queued.id, message);
      }
    } catch (error) { console.error('[LexicalSense generation worker failure]', error); }
    finally { this.working = false; }
  }

}
