import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { ProgressReadModel } from './progress-read-model.port';
@Injectable()
export class PrismaProgressReadModel implements ProgressReadModel {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  overview(asOf: Date) {
    return this.db.$transaction(async (tx) => {
      const [total, states, reviews] = await Promise.all([
        tx.lexicalSense.count(),
        tx.fsrsState.findMany({ where: { learnerId: 'local' }, select: { dueAt: true } }),
        tx.fsrsReview.findMany({ where: { reviewedAt: { lte: asOf } }, select: { reviewEventId: true, lexicalSenseId: true, rating: true, reviewedAt: true, studyAttempt: { select: { kind: true } } }, orderBy: [{ reviewedAt: 'asc' }, { reviewEventId: 'asc' }] }),
      ]);
      return { total, states, reviews };
    });
  }
  memory() { return this.db.$transaction(async (tx) => ({ states: await tx.fsrsState.findMany({ where: { learnerId: 'local' } }), configurations: await tx.fsrsConfigRevision.findMany() })); }
  simulation(asOf: Date, historyFrom: Date) {
    return this.db.$transaction(async (tx) => {
      const [states, available, config, reviews] = await Promise.all([
        tx.fsrsState.findMany({ where: { learnerId: 'local' }, orderBy: [{ dueAt: 'asc' }, { lexicalSenseId: 'asc' }] }),
        tx.lexicalSense.findMany({ where: { fsrsStates: { none: {} } }, select: { id: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] }),
        tx.fsrsConfigRevision.findFirst({ orderBy: { revision: 'desc' } }),
        tx.fsrsReview.findMany({ where: { reviewedAt: { gte: historyFrom, lte: asOf } }, select: { rating: true, reviewedAt: true, studyAttempt: { select: { kind: true } } } }),
      ]);
      return { states, available, config, reviews };
    });
  }
}
