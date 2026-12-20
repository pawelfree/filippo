import { BadGatewayException, BadRequestException, ConflictException, Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { enqueueTask } from '../background-tasks/task-outbox';
import { publishPending } from '../background-tasks/publish-pending';
import { ExerciseVerificationService } from './exercise-verification.service';
import { BackgroundResponsePending, BackgroundResponseRetryable, BackgroundResponseUnavailable } from '../exercise-generation/exercise-generator.port';
import { verificationCheckpoint } from './verification-checkpoint';
import { hasUnverifiedExercises } from '../exercise-catalog/verification-eligibility';

@Injectable()
export class VerificationJobService  {
  constructor(@Inject(PrismaService) private readonly db: PrismaService,
    @Inject(ExerciseVerificationService) private readonly verification: ExerciseVerificationService) {}
  async current() {
    return this.db.verificationJob.findFirst({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true, origin: true, status: true, error: true, createdAt: true, updatedAt: true, completedAt: true } });
  }
  async history() {
    return this.db.verificationJob.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 50, select: { id: true, origin: true, status: true, error: true, createdAt: true, completedAt: true } });
  }
  async start(work?: { kind: 'review'; ids: unknown } | { kind: 'repair'; id: string; hash: unknown }) {
    if (work?.kind === 'review' && (!Array.isArray(work.ids) || !work.ids.length || work.ids.length > 10 || work.ids.some(id => typeof id !== 'string' || !id) || new Set(work.ids).size !== work.ids.length)) throw new BadRequestException('Podaj od 1 do 10 różnych identyfikatorów ćwiczeń.');
    if (work?.kind === 'repair' && (!work.id || typeof work.hash !== 'string' || !work.hash)) throw new BadRequestException('Niepoprawny identyfikator lub wersja ćwiczenia.');
    let job;
    try {
      job = await this.db.$transaction(async tx => {
        const existing = await tx.verificationJob.findFirst({ where: { status: { in: ['queued', 'running', 'stopping'] } } });
        if (existing) { if (work) throw new ConflictException('Weryfikacja jest już uruchomiona.'); return existing; }
        const created = await tx.verificationJob.create({ data: { status: 'queued', origin: 'manual', checkpointJson: work ? JSON.stringify({ work, requests: {}, single: true }) : null } });
        await enqueueTask(tx, 'verification', created.id, `step-${randomUUID()}`);
        return created;
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
      const existing = await this.db.verificationJob.findFirst({ where: { status: { in: ['queued', 'running', 'stopping'] } } });
      if (!existing) throw error;
      if (work) throw new ConflictException('Weryfikacja jest już uruchomiona.');
      job = existing;
    }
    await publishPending(this.db);
    return { id: job.id, status: job.status };
  }
  async stop() {
    const active = await this.db.verificationJob.findFirst({ where: { status: { in: ['queued', 'running', 'stopping'] } }, select: { id: true } });
    if (active) {
      await this.db.$transaction(async tx => {
        const queued = await tx.verificationJob.findUnique({ where: { id: active.id } });
        if (!queued || queued.status !== 'queued') return;
        const checkpoint = verificationCheckpoint(queued.checkpointJson);
        if (checkpoint.work && !checkpoint.done) {
          checkpoint.stopAfterStep = true;
          await tx.verificationJob.updateMany({ where: { id: active.id, status: 'queued', checkpointJson: queued.checkpointJson }, data: { checkpointJson: JSON.stringify(checkpoint) } });
        } else await tx.verificationJob.updateMany({ where: { id: active.id, status: 'queued', checkpointJson: queued.checkpointJson }, data: { status: 'stopped', completedAt: new Date() } });
      });
      await this.db.verificationJob.updateMany({ where: { id: active.id, status: 'running' }, data: { status: 'stopping' } });
    }
    return this.current();
  }
  async recoverInterrupted() {
    const expired = await this.db.verificationJob.findMany({ where: { status: { in: ['running', 'stopping'] }, leaseUntil: { lt: new Date() } } });
    for (const job of expired) {
      let state: any;
      try { state = verificationCheckpoint(job.checkpointJson); } catch {
        await this.db.verificationJob.updateMany({ where: { id: job.id, status: job.status, leaseToken: job.leaseToken, leaseUntil: job.leaseUntil }, data: { status: 'failed', error: 'Nie można odczytać zapisanego stanu weryfikacji.', leaseToken: null, leaseUntil: null, completedAt: new Date() } });
        continue;
      }
      const unknown = Object.values<any>(state.requests || {}).some(entry => entry.status === 'starting' && !entry.id);
      if (job.status === 'stopping' && state.work) state.stopAfterStep = true;
      await this.db.verificationJob.updateMany({ where: { id: job.id, status: job.status, leaseToken: job.leaseToken, leaseUntil: job.leaseUntil }, data: unknown
        ? { status: 'failed', error: 'Przerwano przed zapisaniem identyfikatora odpowiedzi OpenAI.', leaseToken: null, leaseUntil: null, completedAt: new Date() }
        : job.status === 'stopping' && !state.work
          ? { status: 'stopped', leaseToken: null, leaseUntil: null, completedAt: new Date() }
          : { status: 'queued', checkpointJson: JSON.stringify(state), leaseToken: null, leaseUntil: null } });
    }
  }
  async run(id: string) {
    const token = randomUUID();
    const claim = await this.db.verificationJob.updateMany({ where: { id, status: 'queued' }, data: { status: 'running', leaseToken: token, leaseUntil: new Date(Date.now() + 120_000), error: null } });
    if (!claim.count) return;
    try {
      let job = await this.db.verificationJob.findUniqueOrThrow({ where: { id } });
      let state = verificationCheckpoint(job.checkpointJson);
      if (!state.work) {
        const inventory = await this.verification.qualityInventory();
        const item = [...inventory.invalid, ...inventory.findings].find(entry => entry.attempts < 3);
        const work = item ? { kind: 'repair', id: item.id, hash: item.hash } : inventory.ids.length ? { kind: 'review', ids: inventory.ids.slice(0, 10) } : null;
        if (work) {
          state = { work, requests: {} };
          const saved = await this.db.verificationJob.updateMany({ where: { id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { checkpointJson: JSON.stringify(state) } });
          if (!saved.count) return;
        }
      }
      if (state.work && !state.done) {
        if (state.work.kind === 'repair') await this.verification.repair(state.work.id, state.work.hash, { id, token });
        else await this.verification.qualityBatch(state.work.ids, { id, token });
      }
      await this.db.$transaction(async tx => {
        const current = await tx.verificationJob.findUnique({ where: { id } });
        if (!current || current.leaseToken !== token || !current.leaseUntil || current.leaseUntil <= new Date() || !['running', 'stopping'].includes(current.status)) return;
        const addedDuringRun = (!state.work || state.single) && await hasUnverifiedExercises(tx);
        const terminal = current.status === 'stopping' || state.stopAfterStep ? 'stopped' : (state.single || !state.work) && !addedDuringRun ? 'ready' : 'queued';
        const saved = await tx.verificationJob.updateMany({ where: { id, leaseToken: token, leaseUntil: { gt: new Date() }, status: current.status }, data: { status: terminal, checkpointJson: null, leaseToken: null, leaseUntil: null, completedAt: terminal === 'queued' ? null : new Date() } });
        if (saved.count && terminal === 'queued') await enqueueTask(tx, 'verification', id, `step-${randomUUID()}`);
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      await publishPending(this.db);
    } catch (error) {
      if (error instanceof BackgroundResponsePending || error instanceof BackgroundResponseRetryable || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') || (error instanceof ConflictException && /przydzielone do nauki/.test(error.message))) {
        await this.db.$transaction(async tx => {
          const current = await tx.verificationJob.findUnique({ where: { id } });
          if (!current || current.leaseToken !== token || !current.leaseUntil || current.leaseUntil <= new Date() || !['running', 'stopping'].includes(current.status)) return;
          const stopped = current.status === 'stopping';
          const changed = await tx.verificationJob.updateMany({ where: { id, status: current.status, leaseToken: token, leaseUntil: { gt: new Date() } }, data: { status: stopped ? 'stopped' : 'queued', leaseToken: null, leaseUntil: null, completedAt: stopped ? new Date() : null } });
          if (changed.count && !stopped) await enqueueTask(tx, 'verification', id, `step-${randomUUID()}`, 0, new Date(Date.now() + (error instanceof BackgroundResponseRetryable ? error.retryAfterMs ?? 15000 : error instanceof ConflictException ? 60000 : 15000)));
        });
        await publishPending(this.db);
      } else {
        await this.db.verificationJob.updateMany({ where: { id, leaseToken: token, status: { in: ['running', 'stopping'] }, leaseUntil: { gt: new Date() } }, data: { status: 'failed', error: error instanceof BackgroundResponseUnavailable || error instanceof BadGatewayException || error instanceof BadRequestException || error instanceof ConflictException ? error.message : 'Nie udało się zakończyć weryfikacji ćwiczeń.', leaseToken: null, leaseUntil: null, completedAt: new Date() } });
      }
    }
  }
}
