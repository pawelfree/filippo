import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { prismaTransaction } from '../transactions/prisma-unit-of-work';
import type { UnitOfWork } from '../transactions/unit-of-work';
import type { MeaningGenerationResult } from './meaning-generator.port';
import type { MeaningJobStore } from './meaning-job-store.port';
@Injectable()
export class PrismaMeaningJobStore implements MeaningJobStore {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  async restart() { await this.db.lexicalSenseGenerationJob.updateMany({ where: { status: { in: ['queued', 'running'] } }, data: { status: 'failed', errorCode: 'server_restarted', errorMessage: 'Serwer został uruchomiony ponownie. Uruchom zadanie ponownie.', completedAt: new Date() } }); }
  async create(items: string[]) { const job = await this.db.lexicalSenseGenerationJob.create({ data: { status: 'queued', itemsJson: JSON.stringify(items) } }); return { id: job.id, status: job.status }; }
  async list() { const jobs = await this.db.lexicalSenseGenerationJob.findMany({ orderBy: { createdAt: 'desc' } }); return jobs.map((job) => ({ id: job.id, retryOfId: job.retryOfId, status: job.status, items: JSON.parse(job.itemsJson), errorCode: job.errorCode, errorMessage: job.errorMessage, createdAt: job.createdAt, completedAt: job.completedAt })); }
  async retry(id: string) {
    const failed = await this.db.lexicalSenseGenerationJob.findUnique({ where: { id } });
    if (!failed) throw new NotFoundException('Nie znaleziono zadania generowania.');
    if (failed.status !== 'failed') throw new BadRequestException('Ponowić można tylko nieudane zadanie.');
    try {
      const job = await this.db.lexicalSenseGenerationJob.create({ data: { status: 'queued', itemsJson: failed.itemsJson, retryOfId: failed.id } });
      return { id: job.id, status: job.status };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new BadRequestException('To zadanie zostało już ponowione.');
      throw error;
    }
  }
  async claimNext() {
    const queued = await this.db.lexicalSenseGenerationJob.findFirst({ where: { status: 'queued' }, orderBy: { createdAt: 'asc' } });
    if (!queued) return null;
    const claimed = await this.db.lexicalSenseGenerationJob.updateMany({ where: { id: queued.id, status: 'queued' }, data: { status: 'running', startedAt: new Date(), errorCode: null, errorMessage: null } });
    return claimed.count ? { id: queued.id, items: JSON.parse(queued.itemsJson) as string[] } : null;
  }
  async finish(id: string, batch: MeaningGenerationResult) {
    await this.db.$transaction(async (tx) => {
      await tx.lexicalSenseGenerationJob.update({ where: { id }, data: { status: 'ready', resultJson: JSON.stringify({ lexical_senses: batch.lexical_senses, deferred: batch.deferred, coverage: batch.coverage }), validationJson: batch.validationWarnings ? JSON.stringify(batch.validationWarnings) : null, completedAt: new Date() } });
      for (let index = 0; index < batch.lexical_senses.length; index += 1) await tx.lexicalSenseGenerationProposal.create({ data: { jobId: id, senseJson: JSON.stringify(batch.lexical_senses[index]), validationWarningsJson: batch.validationWarnings ? JSON.stringify(batch.validationWarnings.filter((warning) => warning.recordIndex === index)) : null } });
    });
  }
  async fail(id: string, message: string) { await this.db.lexicalSenseGenerationJob.update({ where: { id }, data: { status: 'failed', errorCode: 'generation_failed', errorMessage: message, completedAt: new Date() } }); }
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
