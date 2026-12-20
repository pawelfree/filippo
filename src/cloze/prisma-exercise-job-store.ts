import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { prismaUnitOfWork } from '../transactions/prisma-unit-of-work';
import { parseJson } from '../shared/json';
import type { ExerciseJobStore } from '../exercise-generation/exercise-job-store.port';
import { randomUUID } from 'node:crypto';
import { exerciseFingerprint } from '../exercise-catalog/verification-eligibility';

@Injectable()
export class PrismaExerciseJobStore implements ExerciseJobStore {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  async claimNext(id?: string) {
    const now = new Date();
    const [queuedJobs, background] = await Promise.all([
      this.db.exerciseGenerationJob.findMany({ where: { ...(id ? { id } : {}), OR: [{ status: 'queued' }, { status: 'running', leaseUntil: { lt: now } }], assignmentId: { not: null } }, include: { assignment: true }, orderBy: { createdAt: 'asc' } }),
      this.db.backgroundExerciseBatch.findMany({ where: { status: { in: ['queued', 'running', 'waiting'] } }, select: { lexicalSenseIdsJson: true } }),
    ]);
    const reserved = new Set(background.flatMap((batch) => parseJson<string[]>(batch.lexicalSenseIdsJson, [])));
    const queued = queuedJobs.find((job) => job.assignment && !reserved.has(job.assignment.lexicalSenseId));
    if (!queued?.assignment) return null;
    const token = randomUUID();
    const claimed = await this.db.exerciseGenerationJob.updateMany({ where: { id: queued.id, status: queued.status, leaseToken: queued.leaseToken, leaseUntil: queued.leaseUntil }, data: { status: 'running', leaseToken: token, leaseUntil: new Date(Date.now() + 120_000) } });
    if (!claimed.count) return null;
    if (queued.status === 'running' && !queued.responseId) { await this.fail(queued.id, 'Przerwano przed zapisaniem identyfikatora generowania.', token); return null; }
    return { id: queued.id, assignmentId: queued.assignment.id, lexicalSenseId: queued.assignment.lexicalSenseId, kind: queued.assignment.kind, createdAt: queued.assignment.createdAt, token, responseId: queued.responseId };
  }
  async rememberResponse(id: string, token: string, responseId: string) { const result = await this.db.exerciseGenerationJob.updateMany({ where: { id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { responseId } }); if (!result.count) throw new Error('Zadanie zostało przejęte.'); }
  async defer(id: string, token: string, delayMs = 20_000) { await this.db.exerciseGenerationJob.updateMany({ where: { id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { leaseToken: null, leaseUntil: new Date(Date.now() + delayMs) } }); }
  async lastAttempt(lexicalSenseId: string, before: Date) {
    const result = await this.db.clozeAttempt.findFirst({ where: { lexicalSenseId, reviewedAt: { lte: before } }, select: { exerciseId: true, reviewedAt: true }, orderBy: [{ reviewedAt: 'desc' }, { eventId: 'desc' }] });
    return result?.exerciseId ? { exerciseId: result.exerciseId, reviewedAt: result.reviewedAt } : null;
  }
  async complete(id: string, apply: Parameters<ExerciseJobStore['complete']>[1], token?: string) {
    return this.db.$transaction(async (tx) => {
      if (token) { const owned = await tx.exerciseGenerationJob.updateMany({ where: { id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { leaseUntil: new Date(Date.now() + 120_000) } }); if (!owned.count) return false; }
      const job = await tx.exerciseGenerationJob.findFirst({ where: { id, status: 'running' }, include: { assignment: true } });
      if (!job?.assignment || job.assignment.status !== 'preparing') return false;
      const { exerciseId, failures } = await apply(prismaUnitOfWork(tx));
      await tx.exerciseGenerationJob.update({ where: { id }, data: { status: exerciseId ? 'ready' : 'failed', failuresJson: JSON.stringify(failures), processed: 1, leaseToken: null, leaseUntil: null } });
      const exercise = exerciseId ? await tx.clozeExercise.findUnique({ where: { id: exerciseId }, include: { verification: true, lexicalSense: { select: { lexicalItem: true, definition: true } } } }) : null;
      const approved = !!exercise && !!exercise.verification && ['ok', 'manual'].includes(exercise.verification.status) && exercise.verification.contentHash === exerciseFingerprint(exercise);
      await tx.clozeAssignment.update({ where: { id: job.assignment.id }, data: { status: exerciseId ? approved ? 'ready' : 'preparing' : 'failed', exerciseId: approved ? exerciseId : null } });
      return true;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }
  async fail(id: string, message: string, token?: string) {
    await this.db.$transaction(async (tx) => {
      const job = await tx.exerciseGenerationJob.findUnique({ where: { id }, include: { assignment: true } });
      if (!job || job.status !== 'running' || (token && job.leaseToken !== token)) return;
      const changed = await tx.exerciseGenerationJob.updateMany({ where: { id, status: 'running', ...(token ? { leaseToken: token, leaseUntil: { gt: new Date() } } : {}) }, data: { status: 'failed', failuresJson: JSON.stringify({ [job.assignment?.lexicalSenseId || 'generation']: message }), processed: 1, leaseToken: null, leaseUntil: null } });
      if (!changed.count) return;
      if (job.assignmentId) await tx.clozeAssignment.updateMany({ where: { id: job.assignmentId, status: 'preparing' }, data: { status: 'failed' } });
    });
  }
}
