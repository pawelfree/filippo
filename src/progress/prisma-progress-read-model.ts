import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { ProgressReadModel } from './progress-read-model.port';
@Injectable()
export class PrismaProgressReadModel implements ProgressReadModel {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  overview(asOf: Date) {
    return this.db.$transaction(async (tx) => {
      const [total, states, reviews, reinforcements] = await Promise.all([
        tx.lexicalSense.count(),
        tx.fsrsState.findMany({ where: { learnerId: 'local' }, select: { dueAt: true } }),
        tx.fsrsReview.findMany({ where: { reviewedAt: { lte: asOf } }, select: { reviewEventId: true, lexicalSenseId: true, rating: true, reviewedAt: true, studyAttempt: { select: { kind: true } } }, orderBy: [{ reviewedAt: 'asc' }, { reviewEventId: 'asc' }] }),
        tx.studyAttempt.findMany({ where: { kind: 'reinforcement', reviewedAt: { lte: asOf } }, select: { reviewedAt: true } }),
      ]);
      return { total, states, reviews, reinforcements };
    });
  }
  memory() { return this.db.$transaction(async (tx) => ({ states: await tx.fsrsState.findMany({ where: { learnerId: 'local' } }), configurations: await tx.fsrsConfigRevision.findMany() })); }
  simulation(asOf: Date, historyFrom: Date, today: string) {
    return this.db.$transaction(async (tx) => {
      const [states, available, config, reviews, attempts] = await Promise.all([
        tx.fsrsState.findMany({ where: { learnerId: 'local' }, orderBy: [{ dueAt: 'asc' }, { lexicalSenseId: 'asc' }] }),
        tx.lexicalSense.findMany({ where: { fsrsStates: { none: {} } }, select: { id: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] }),
        tx.fsrsConfigRevision.findFirst({ orderBy: { revision: 'desc' } }),
        tx.fsrsReview.findMany({ where: { reviewedAt: { gte: historyFrom, lte: asOf } }, select: { rating: true, reviewedAt: true, studyAttempt: { select: { kind: true } } } }),
        tx.studyAttempt.findMany({ where: { dayKey: today, reviewedAt: { lte: asOf } }, select: { lexicalSenseId: true, rating: true, kind: true, reviewedAt: true, eventId: true }, orderBy: [{ reviewedAt: 'desc' }, { eventId: 'desc' }] }),
      ]);
      return { states, available, config, reviews, attempts };
    });
  }
}
