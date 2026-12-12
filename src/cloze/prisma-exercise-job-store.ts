import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { prismaUnitOfWork } from '../transactions/prisma-unit-of-work';
import { parseJson } from '../shared/json';
import type { ExerciseJobStore } from '../exercise-generation/exercise-job-store.port';

@Injectable()
export class PrismaExerciseJobStore implements ExerciseJobStore {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  async restart() {
    await this.db.exerciseGenerationJob.updateMany({ where: { status: 'running' }, data: { status: 'failed' } });
    await this.db.clozeAssignment.updateMany({ where: { status: 'preparing', generationJob: { is: { status: 'failed' } } }, data: { status: 'failed' } });
  }
  async claimNext() {
    const [queuedJobs, background] = await Promise.all([
      this.db.exerciseGenerationJob.findMany({ where: { status: 'queued', assignmentId: { not: null } }, include: { assignment: true }, orderBy: { createdAt: 'asc' } }),
      this.db.backgroundExerciseBatch.findMany({ where: { status: { in: ['running', 'waiting'] } }, select: { lexicalSenseIdsJson: true } }),
    ]);
    const reserved = new Set(background.flatMap((batch) => parseJson<string[]>(batch.lexicalSenseIdsJson, [])));
    const queued = queuedJobs.find((job) => job.assignment && !reserved.has(job.assignment.lexicalSenseId));
    if (!queued?.assignment) return null;
    const claimed = await this.db.exerciseGenerationJob.updateMany({ where: { id: queued.id, status: 'queued' }, data: { status: 'running' } });
    return claimed.count ? { id: queued.id, assignmentId: queued.assignment.id, lexicalSenseId: queued.assignment.lexicalSenseId, kind: queued.assignment.kind, createdAt: queued.assignment.createdAt } : null;
  }
  async lastAttempt(lexicalSenseId: string, before: Date) {
    const result = await this.db.clozeAttempt.findFirst({ where: { lexicalSenseId, reviewedAt: { lte: before } }, select: { exerciseId: true, reviewedAt: true }, orderBy: [{ reviewedAt: 'desc' }, { eventId: 'desc' }] });
    return result?.exerciseId ? { exerciseId: result.exerciseId, reviewedAt: result.reviewedAt } : null;
  }
  async complete(id: string, apply: Parameters<ExerciseJobStore['complete']>[1]) {
    return this.db.$transaction(async (tx) => {
      const job = await tx.exerciseGenerationJob.findFirst({ where: { id, status: 'running' }, include: { assignment: true } });
      if (!job?.assignment || job.assignment.status !== 'preparing') return false;
      const { exerciseId, failures } = await apply(prismaUnitOfWork(tx));
      await tx.exerciseGenerationJob.update({ where: { id }, data: { status: exerciseId ? 'ready' : 'failed', failuresJson: JSON.stringify(failures), processed: 1 } });
      await tx.clozeAssignment.update({ where: { id: job.assignment.id }, data: { status: exerciseId ? 'ready' : 'failed', exerciseId } });
      return true;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
  async fail(id: string, message: string) {
    await this.db.$transaction(async (tx) => {
      const job = await tx.exerciseGenerationJob.findUnique({ where: { id }, include: { assignment: true } });
      if (!job || job.status !== 'running') return;
      await tx.exerciseGenerationJob.update({ where: { id }, data: { status: 'failed', failuresJson: JSON.stringify({ [job.assignment?.lexicalSenseId || 'generation']: message }), processed: 1 } });
      if (job.assignmentId) await tx.clozeAssignment.updateMany({ where: { id: job.assignmentId, status: 'preparing' }, data: { status: 'failed' } });
    });
  }
}
