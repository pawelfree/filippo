import { Inject, Injectable } from '@nestjs/common';
import { MEANING_JOB_STORE, type MeaningJobStore } from './meaning-job-store.port';
import { MEANING_GENERATOR, MeaningResponsePending, MeaningResponseRetryable, type MeaningGeneratorPort } from './meaning-generator.port';

@Injectable()
export class MeaningGenerationWorker  {
  private working = false;
  constructor(@Inject(MEANING_JOB_STORE) private readonly jobs: MeaningJobStore, @Inject(MEANING_GENERATOR) private readonly generator: MeaningGeneratorPort) {}
  async runNextJob(id?: string): Promise<void> {
    if (this.working) return;
    this.working = true;
    try {
      const queued = await this.jobs.claimNext(id);
      if (!queued) return;
      const items = queued.items;
      try {
        const batch = await this.generator.generate(items, { responseId: queued.responseId ?? undefined, onResponseId: (id) => this.jobs.rememberResponse(queued.id, queued.token, id) });
        await this.jobs.finish(queued.id, batch, queued.token);
      } catch (error) {
        if (error instanceof MeaningResponsePending || error instanceof MeaningResponseRetryable) {
          await this.jobs.defer(queued.id, queued.token, error instanceof MeaningResponseRetryable ? error.retryAfterMs : undefined);
          return;
        }
        const message = error instanceof Error ? error.message : 'Nie udało się wygenerować propozycji.';
        await this.jobs.fail(queued.id, message, queued.token);
      }
    } catch (error) { console.error('[LexicalSense generation worker failure]', error); }
    finally { this.working = false; }
  }

}
