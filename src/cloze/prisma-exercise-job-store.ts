import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { prismaUnitOfWork } from '../transactions/prisma-unit-of-work';
import type { ExerciseJobStore } from '../exercise-generation/exercise-job-store.port';

@Injectable()
export class PrismaExerciseJobStore implements ExerciseJobStore {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  async restart() { await this.db.clozeSession.updateMany({ where: { status: 'running' }, data: { status: 'failed' } }); }
  async claimNext() {
    const queued = await this.db.clozeSession.findFirst({ where: { status: 'queued' }, orderBy: { createdAt: 'asc' } });
    if (!queued) return null;
    const claimed = await this.db.clozeSession.updateMany({ where: { id: queued.id, status: 'queued' }, data: { status: 'running' } });
    return claimed.count ? queued : null;
  }
  lastAttempt(lexicalSenseId: string, before: Date) {
    return this.db.clozeAttempt.findFirst({ where: { lexicalSenseId, reviewedAt: { lte: before } }, select: { exerciseId: true, reviewedAt: true }, orderBy: [{ reviewedAt: 'desc' }, { eventId: 'desc' }] });
  }
  async prepare(id: string, assignments: Record<string, string>, total: number) {
    const changed = await this.db.clozeSession.updateMany({ where: { id, status: 'running' }, data: { exerciseIdsJson: JSON.stringify(assignments), generationTotal: total, generationProcessed: 0 } });
    return !!changed.count;
  }
  async commitBatch(id: string, apply: Parameters<ExerciseJobStore['commitBatch']>[1]) {
    return this.db.$transaction(async (tx) => {
      if (!await tx.clozeSession.findFirst({ where: { id, status: 'running' }, select: { id: true } })) return false;
      const { assignments, failures, processed } = await apply(prismaUnitOfWork(tx));
      await tx.clozeSession.updateMany({ where: { id, status: 'running' }, data: { failuresJson: JSON.stringify(failures), exerciseIdsJson: JSON.stringify(assignments), generationProcessed: { increment: processed } } });
      return true;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
  async finish(id: string, failures: Record<string, string>, requested: boolean) { await this.db.clozeSession.updateMany({ where: { id, status: 'running' }, data: { status: 'ready', failuresJson: JSON.stringify(failures), generationRequested: requested } }); }
  async fail(id: string) { await this.db.clozeSession.updateMany({ where: { id, status: 'running' }, data: { status: 'failed' } }); }
}
