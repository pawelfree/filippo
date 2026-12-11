import { ConflictException, Inject, Injectable } from '@nestjs/common';
import type { FsrsState } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { FsrsService } from '../fsrs/fsrs.service';
import type { UnitOfWork } from '../transactions/unit-of-work';
import { prismaTransaction } from '../transactions/prisma-unit-of-work';
import type { ReviewSchedulerPort, ReviewRating, ReviewSnapshot } from './review-scheduler.port';

@Injectable()
export class FsrsReviewScheduler implements ReviewSchedulerPort {
  constructor(@Inject(PrismaService) private readonly db: PrismaService, @Inject(FsrsService) private readonly fsrs: FsrsService) {}
  private client(unit?: UnitOfWork) { return unit ? prismaTransaction(unit) : this.db; }
  async due(now: Date, excluded: string[], unit?: UnitOfWork) {
    return this.client(unit).fsrsState.findMany({ where: { learnerId: 'local', dueAt: { lte: now }, lexicalSenseId: { notIn: excluded } }, select: { lexicalSenseId: true, dueAt: true, version: true }, orderBy: [{ dueAt: 'asc' }, { lexicalSenseId: 'asc' }] });
  }
  async futureDue(now: Date, unit?: UnitOfWork) {
    return (await this.client(unit).fsrsState.findFirst({ where: { learnerId: 'local', dueAt: { gt: now } }, select: { dueAt: true }, orderBy: { dueAt: 'asc' } }))?.dueAt ?? null;
  }
  async states(ids: string[], unit?: UnitOfWork) {
    return this.client(unit).fsrsState.findMany({ where: { learnerId: 'local', lexicalSenseId: { in: ids } }, select: { lexicalSenseId: true, dueAt: true, version: true } });
  }
  async allScheduled(unit?: UnitOfWork) { return (await this.client(unit).fsrsState.findMany({ select: { lexicalSenseId: true } })).map((row) => row.lexicalSenseId); }
  async revision(unit?: UnitOfWork) { return (await this.client(unit).fsrsConfigRevision.findFirst({ orderBy: { revision: 'desc' }, select: { revision: true } }))?.revision ?? 0; }
  async assertComplete(unit?: UnitOfWork) {
    const incomplete = await this.client(unit).fsrsState.findFirst({ where: { OR: [{ learnerId: { not: 'local' } }, { schedulerData: null }, { configRevision: null }] }, select: { id: true } });
    if (incomplete) throw new ConflictException('Starszy stan FSRS wymaga migracji przed użyciem.');
  }
  async validateState(id: string, unit?: UnitOfWork) {
    const state = await this.client(unit).fsrsState.findUnique({ where: { learnerId_lexicalSenseId: { learnerId: 'local', lexicalSenseId: id } } });
    if (state) this.fsrs.readStoredCard(state);
  }
  validateSnapshot(state: FsrsState): void { this.fsrs.readStoredCard(state); }
  async state(id: string, unit?: UnitOfWork) {
    const db = this.client(unit);
    const state = await db.fsrsState.findUnique({ where: { learnerId_lexicalSenseId: { learnerId: 'local', lexicalSenseId: id } } });
    if (!state && await db.fsrsState.findFirst({ where: { lexicalSenseId: id }, select: { id: true } })) throw new ConflictException('Starszy stan FSRS wymaga migracji przed użyciem.');
    if (state) this.fsrs.readStoredCard(state);
    return state ? { lexicalSenseId: id, dueAt: state.dueAt, version: state.version } : null;
  }
  async reset(unit: UnitOfWork) {
    const db = this.client(unit);
    const config = await db.fsrsConfigRevision.findFirst({ orderBy: { revision: 'desc' } });
    if (!config) throw new ConflictException('Brak konfiguracji FSRS.');
    await db.fsrsReview.deleteMany();
    await db.fsrsState.deleteMany();
    await db.fsrsConfigRevision.create({ data: { revision: config.revision + 1, modelVersion: config.modelVersion, overridesJson: config.overridesJson } });
  }
  async prepare(): Promise<void> { await this.fsrs.getConfig(); }
  assertModelVersion(version: string): void { this.fsrs.assertModelVersion(version); }
  reviewSnapshot() { return this.db.fsrsReview.findMany({ select: { reviewEventId: true, lexicalSenseId: true } }); }
  async hasNewReview(unit: UnitOfWork, senseId: string, snapshot: unknown, selectedAt: Date): Promise<boolean> {
    const db = prismaTransaction(unit);
    if (Array.isArray(snapshot) && snapshot.every((item) => typeof item === 'string')) {
      const known = new Set(snapshot);
      const rows = await db.fsrsReview.findMany({ where: { lexicalSenseId: senseId }, select: { reviewEventId: true } });
      return rows.some((row) => !known.has(row.reviewEventId));
    }
    return !!await db.fsrsReview.findFirst({ where: { lexicalSenseId: senseId, createdAt: { gte: selectedAt } }, select: { reviewEventId: true } });
  }
  async applyReview(unit: UnitOfWork, input: { reviewEventId: string; lexicalSenseId: string; rating: ReviewRating; reviewedAt: Date }, options?: { meaningVerified: boolean }): Promise<void> {
    await this.fsrs.applyReviewInTransaction(prismaTransaction(unit), input, options);
  }
  prepareReview(input: { reviewEventId: string; lexicalSenseId: string; rating: ReviewRating; reviewedAt: Date }, snapshot: ReviewSnapshot) {
    return this.fsrs.prepareReview(input, snapshot);
  }
}
