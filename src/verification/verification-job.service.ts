import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { enqueueTask } from '../background-tasks/task-outbox';
import { publishPending } from '../background-tasks/publish-pending';
import { ExerciseVerificationService } from './exercise-verification.service';

@Injectable()
export class VerificationJobService  {
  constructor(@Inject(PrismaService) private readonly db: PrismaService,
    @Inject(ExerciseVerificationService) private readonly verification: ExerciseVerificationService) {}
  async current() {
    return this.db.verificationJob.findFirst({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: { id: true, status: true, error: true, createdAt: true, updatedAt: true, completedAt: true } });
  }
  async start() {
    let job;
    try {
      job = await this.db.$transaction(async tx => {
        const existing = await tx.verificationJob.findFirst({ where: { status: { in: ['queued', 'running', 'stopping'] } } });
        if (existing) return existing;
        const created = await tx.verificationJob.create({ data: { status: 'queued' } });
        await enqueueTask(tx, 'verification', created.id, `step-${randomUUID()}`);
        return created;
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
      const existing = await this.db.verificationJob.findFirst({ where: { status: { in: ['queued', 'running', 'stopping'] } } });
      if (!existing) throw error;
      job = existing;
    }
    await publishPending(this.db);
    return { id: job.id, status: job.status };
  }
  async stop() {
    const active = await this.db.verificationJob.findFirst({ where: { status: { in: ['queued', 'running', 'stopping'] } }, select: { id: true } });
    if (active) {
      await this.db.verificationJob.updateMany({ where: { id: active.id, status: 'queued' }, data: { status: 'stopped', completedAt: new Date() } });
      await this.db.verificationJob.updateMany({ where: { id: active.id, status: 'running' }, data: { status: 'stopping' } });
    }
    return this.current();
  }
  async recoverInterrupted() {
    await this.db.verificationJob.updateMany({ where: { status: { in: ['running', 'stopping'] }, leaseUntil: { lt: new Date() } }, data: { status: 'failed', error: 'Weryfikacja została przerwana podczas przetwarzania.', leaseToken: null, leaseUntil: null, completedAt: new Date() } });
  }
  async run(id: string) {
    const token = randomUUID();
    const claim = await this.db.verificationJob.updateMany({ where: { id, status: 'queued' }, data: { status: 'running', leaseToken: token, leaseUntil: new Date(Date.now() + 540_000), error: null } });
    if (!claim.count) return;
    try {
      const inventory = await this.verification.qualityInventory();
      const item = [...inventory.invalid, ...inventory.findings].find(entry => entry.attempts < 3);
      let finished = false;
      if (item) await this.verification.repair(item.id, item.hash, { id, token });
      else if (inventory.ids.length) await this.verification.qualityBatch(inventory.ids.slice(0, 10), { id, token });
      else finished = true;
      await this.db.$transaction(async tx => {
        const current = await tx.verificationJob.findUnique({ where: { id } });
        if (!current || current.leaseToken !== token || !current.leaseUntil || current.leaseUntil <= new Date() || !['running', 'stopping'].includes(current.status)) return;
        const terminal = current.status === 'stopping' ? 'stopped' : finished ? 'ready' : 'queued';
        const saved = await tx.verificationJob.updateMany({ where: { id, leaseToken: token, leaseUntil: { gt: new Date() }, status: current.status }, data: { status: terminal, leaseToken: null, leaseUntil: null, completedAt: terminal === 'queued' ? null : new Date() } });
        if (saved.count && terminal === 'queued') await enqueueTask(tx, 'verification', id, `step-${randomUUID()}`);
      });
      await publishPending(this.db);
    } catch {
      await this.db.verificationJob.updateMany({ where: { id, leaseToken: token, status: { in: ['running', 'stopping'] } }, data: { status: 'failed', error: 'Nie udało się zakończyć weryfikacji ćwiczeń.', leaseToken: null, leaseUntil: null, completedAt: new Date() } });
    }
  }
}
