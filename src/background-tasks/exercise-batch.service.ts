import { BadGatewayException, HttpException, Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { EXERCISE_GENERATOR, BackgroundResponsePending, BackgroundResponseRetryable, BackgroundResponseUnavailable, BackgroundStartRateLimited, type ExerciseGeneratorPort } from '../exercise-generation/exercise-generator.port';
import { PrismaBackgroundBatchStore } from '../exercise-generation/prisma-background-batch-store';
import { parseJson } from '../shared/json';
import { Prisma } from '@prisma/client';

@Injectable()
export class CloudExerciseBatchService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService,
    @Inject(EXERCISE_GENERATOR) private readonly generator: ExerciseGeneratorPort,
    @Inject(PrismaBackgroundBatchStore) private readonly batches: PrismaBackgroundBatchStore) {}

  async run(id: string): Promise<void> {
    const now = new Date();
    const row = await this.db.backgroundExerciseBatch.findUnique({ where: { id } });
    if (!row || !['queued', 'running', 'waiting'].includes(row.status)) return;
    if (row.leaseUntil && row.leaseUntil > now) return;
    const token = randomUUID();
    const claim = await this.db.$transaction(async tx => {
      // Serialize admission across Cloud Run instances; pending OpenAI responses occupy a slot.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(723194002)::text`;
      if (row.status === 'queued') {
        const active = await tx.backgroundExerciseBatch.count({ where: { OR: [{ status: 'running' }, { status: 'waiting', responseId: { not: null } }] } });
        if (active >= 2) return { count: 0 };
      }
      return tx.backgroundExerciseBatch.updateMany({ where: { id, status: row.status, leaseToken: row.leaseToken, leaseUntil: row.leaseUntil }, data: { status: 'running', leaseToken: token, leaseUntil: new Date(now.getTime() + 120_000) } });
    });
    if (!claim.count) return;
    const ids = parseJson<string[]>(row.lexicalSenseIdsJson, []);
    if (row.status !== 'queued' && !row.responseId) {
      await this.fail(id, token, ids, 'Przerwano przed zapisaniem identyfikatora generowania.');
      return;
    }
    let responseId = row.responseId;
    try {
      const result = await this.generator.generate(ids, {
        responseId: responseId || undefined,
        onResponseId: async value => {
          const saved = await this.db.backgroundExerciseBatch.updateMany({ where: { id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { responseId: value } });
          if (!saved.count) throw new Error('Zadanie zostało przejęte.');
          responseId = value;
        },
      });
      await this.batches.save(id, ids, result, token);
    } catch (error) {
      if (error instanceof BackgroundStartRateLimited && (!responseId || error.terminalResponse)) {
        const previous = parseJson<Record<string, string>>(row.failuresJson || '{}', {});
        const attempts = Number(/Próba (\d+)\/8\./.exec(previous.generation || '')?.[1] || 0) + 1;
        if (attempts >= 8) { await this.fail(id, token, ids, 'OpenAI nadal ogranicza liczbę żądań. Uruchom przygotowanie ponownie później.'); return; }
        const delay = Math.max(error.retryAfterMs ?? 0, Math.min(120_000, 15_000 * 2 ** (attempts - 1))) + Math.floor(Math.random() * 5_000);
        const failuresJson = JSON.stringify({ generation: `OpenAI chwilowo ogranicza liczbę żądań. Oczekuje ponowienia. Próba ${attempts}/8.` });
        await this.db.backgroundExerciseBatch.updateMany({ where: { id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { status: 'queued', responseId: null, leaseToken: null, leaseUntil: new Date(Date.now() + delay), failuresJson } });
        return;
      }
      const retryable = error instanceof BackgroundResponsePending || error instanceof BackgroundResponseRetryable || (!!responseId && !(error instanceof BackgroundResponseUnavailable) && (error instanceof BadGatewayException || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') || (error instanceof HttpException && error.getStatus() === 429 && error.message.includes('chwilowo'))));
      if (retryable && responseId) {
        const delay = error instanceof BackgroundResponseRetryable ? error.retryAfterMs : undefined;
        await this.db.backgroundExerciseBatch.updateMany({ where: { id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { status: 'waiting', leaseToken: null, leaseUntil: delay ? new Date(Date.now() + delay) : null } });
      } else {
        const message = error instanceof BackgroundResponseUnavailable || error instanceof HttpException ? error.message : 'Nie udało się wygenerować ćwiczeń.';
        await this.fail(id, token, ids, message);
      }
    }
  }
  private async fail(id: string, token: string, ids: string[], message: string) {
    await this.db.backgroundExerciseBatch.updateMany({ where: { id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { status: 'failed', leaseToken: null, leaseUntil: null, failuresJson: JSON.stringify(Object.fromEntries(ids.map(senseId => [senseId, message]))) } });
  }
}
