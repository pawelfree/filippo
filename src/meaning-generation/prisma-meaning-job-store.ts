import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { prismaTransaction } from '../transactions/prisma-unit-of-work';
import type { UnitOfWork } from '../transactions/unit-of-work';
import type { MeaningGenerationResult } from './meaning-generator.port';
import type { MeaningJobStore } from './meaning-job-store.port';
import { randomUUID } from 'node:crypto';
import { enqueueTask } from '../background-tasks/task-outbox';
import { publishPending } from '../background-tasks/publish-pending';
@Injectable()
export class PrismaMeaningJobStore implements MeaningJobStore {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  async create(items: string[]) { const job = await this.db.$transaction(async (tx) => { const row = await tx.lexicalSenseGenerationJob.create({ data: { status: 'queued', itemsJson: JSON.stringify(items) } }); await enqueueTask(tx, 'meaning', row.id, 'run'); return { id: row.id, status: row.status }; }); await publishPending(this.db); return job; }
  async list() { const jobs = await this.db.lexicalSenseGenerationJob.findMany({ orderBy: { createdAt: 'desc' } }); return jobs.map((job) => ({ id: job.id, retryOfId: job.retryOfId, status: job.status, items: JSON.parse(job.itemsJson), errorCode: job.errorCode, errorMessage: job.errorMessage, createdAt: job.createdAt, completedAt: job.completedAt })); }
  async retry(id: string) {
    const failed = await this.db.lexicalSenseGenerationJob.findUnique({ where: { id } });
    if (!failed) throw new NotFoundException('Nie znaleziono zadania generowania.');
    if (failed.status !== 'failed') throw new BadRequestException('Ponowić można tylko nieudane zadanie.');
    try {
      const job = await this.db.$transaction(async (tx) => { const row = await tx.lexicalSenseGenerationJob.create({ data: { status: 'queued', itemsJson: failed.itemsJson, retryOfId: failed.id } }); await enqueueTask(tx, 'meaning', row.id, 'run'); return { id: row.id, status: row.status }; });
      await publishPending(this.db); return job;
    } catch (error) {
      if (error instanceof Error && error.name === 'PrismaClientKnownRequestError' && 'code' in error && error.code === 'P2002') throw new BadRequestException('To zadanie zostało już ponowione.');
      throw error;
    }
  }
  async claimNext(id?: string) {
    const now = new Date();
    const eligible = { OR: [{ status: 'queued' }, { status: 'running', OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }] }] };
    const queued = await this.db.lexicalSenseGenerationJob.findFirst({ where: { ...eligible, ...(id ? { id } : {}) }, orderBy: { createdAt: 'asc' } });
    if (!queued) return null;
    const token = randomUUID();
    const claimed = await this.db.lexicalSenseGenerationJob.updateMany({ where: { id: queued.id, ...eligible }, data: { status: 'running', leaseToken: token, leaseUntil: new Date(Date.now() + 120_000), startedAt: queued.startedAt ?? now, errorCode: null, errorMessage: null } });
    if (!claimed.count) return null;
    if (queued.status === 'running' && !queued.responseId) {
      await this.fail(queued.id, 'Przerwano przed zapisaniem identyfikatora odpowiedzi OpenAI. Możesz ponowić zadanie.', token);
      return null;
    }
    return { id: queued.id, items: JSON.parse(queued.itemsJson) as string[], responseId: queued.responseId, token };
  }
  async rememberResponse(id: string, token: string, responseId: string) {
    const saved = await this.db.lexicalSenseGenerationJob.updateMany({ where: { id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { responseId } });
    if (!saved.count) throw new Error('Zadanie zostało przejęte przez inny proces.');
  }
  async defer(id: string, token: string, delayMs = 20_000) {
    await this.db.lexicalSenseGenerationJob.updateMany({ where: { id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { leaseToken: null, leaseUntil: new Date(Date.now() + delayMs) } });
  }
  async finish(id: string, batch: MeaningGenerationResult, token: string) {
    await this.db.$transaction(async (tx) => {
      const owned = await tx.lexicalSenseGenerationJob.updateMany({ where: { id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { status: 'ready', leaseToken: null, leaseUntil: null, resultJson: JSON.stringify({ lexical_senses: batch.lexical_senses, deferred: batch.deferred, coverage: batch.coverage }), validationJson: batch.validationWarnings ? JSON.stringify(batch.validationWarnings) : null, completedAt: new Date() } });
      if (!owned.count) return;
      for (let index = 0; index < batch.lexical_senses.length; index += 1) await tx.lexicalSenseGenerationProposal.create({ data: { jobId: id, senseJson: JSON.stringify(batch.lexical_senses[index]), validationWarningsJson: batch.validationWarnings ? JSON.stringify(batch.validationWarnings.filter((warning) => warning.recordIndex === index)) : null } });
    });
  }
  async fail(id: string, message: string, token: string) { await this.db.lexicalSenseGenerationJob.updateMany({ where: { id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { status: 'failed', leaseToken: null, leaseUntil: null, errorCode: 'generation_failed', errorMessage: message, completedAt: new Date() } }); }
  proposals() { return this.db.lexicalSenseGenerationProposal.findMany({ orderBy: { createdAt: 'asc' } }); }
  proposal(unit: UnitOfWork, id: string) { return prismaTransaction(unit).lexicalSenseGenerationProposal.findUnique({ where: { id } }); }
  async deleteProposal(unit: UnitOfWork, id: string) { await prismaTransaction(unit).lexicalSenseGenerationProposal.delete({ where: { id } }); }
  async reject(id: string) {
    const proposal = await this.db.lexicalSenseGenerationProposal.findUnique({ where: { id } });
    if (!proposal) throw new NotFoundException('Nie znaleziono propozycji.');
    await this.db.$transaction([
      this.db.rejectedLexicalSenseProposal.create({ data: { sourceProposalId: proposal.id, jobId: proposal.jobId, senseJson: proposal.senseJson, validationWarningsJson: proposal.validationWarningsJson } }),
      this.db.lexicalSenseGenerationProposal.delete({ where: { id } }),
    ]);
  }
}
