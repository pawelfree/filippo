import { BadRequestException } from '@nestjs/common';
import { Prisma, type DailyStudyPlan as DailyStudyPlanRecord } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { dayKey } from '../shared/study-day';
import { parseJson } from '../shared/json';

const idsOf = (value: string) => parseJson<string[]>(value, []);
const previousDay = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);

export class DailyStudyPlan {
  constructor(private readonly db: PrismaService, private readonly ready: () => Promise<Set<string>>) {}

  async setting() { return { dailyLimit: (await this.db.dailyStudySettings.findUnique({ where: { id: 'local' } }))?.dailyLimit ?? 30 }; }

  async claimGoal(eventId: unknown, now = new Date()): Promise<{ achieved: boolean; dayKey?: string }> {
    if (typeof eventId !== 'string' || !eventId.trim()) throw new BadRequestException('Brak identyfikatora odpowiedzi.');
    const day = dayKey(now);
    const plan = await this.db.dailyStudyPlan.findUnique({ where: { dayKey: day } });
    if (!plan) return { achieved: false };
    if (plan.goalNotificationEventId) return plan.goalNotificationEventId === eventId ? { achieved: true, dayKey: day } : { achieved: false };
    const ids = idsOf(plan.senseIdsJson);
    if (!ids.length) return { achieved: false };
    const attempts = await this.db.studyAttempt.findMany({ where: { dayKey: day, kind: 'new', lexicalSenseId: { in: ids } }, select: { eventId: true, lexicalSenseId: true }, orderBy: [{ reviewedAt: 'asc' }, { eventId: 'asc' }] });
    const seen = new Set<string>();
    let completingEvent: string | undefined;
    for (const attempt of attempts) {
      seen.add(attempt.lexicalSenseId);
      if (seen.size === ids.length) { completingEvent = attempt.eventId; break; }
    }
    if (completingEvent !== eventId) return { achieved: false };
    const updated = await this.db.dailyStudyPlan.updateMany({ where: { dayKey: day, senseIdsJson: plan.senseIdsJson, goalNotificationEventId: null }, data: { goalNotificationEventId: eventId } });
    if (updated.count) return { achieved: true, dayKey: day };
    const current = await this.db.dailyStudyPlan.findUnique({ where: { dayKey: day } });
    return current?.goalNotificationEventId === eventId ? { achieved: true, dayKey: day } : { achieved: false };
  }

  async setLimit(value: unknown, now = new Date()) {
    if (!Number.isSafeInteger(value) || (value as number) < 1 || (value as number) > 50) throw new BadRequestException('Podaj liczbę od 1 do 50.');
    await this.ensure(now);
    await this.db.dailyStudySettings.upsert({ where: { id: 'local' }, create: { id: 'local', dailyLimit: value as number }, update: { dailyLimit: value as number } });
    return { dailyLimit: value as number };
  }

  async ensure(now = new Date()): Promise<DailyStudyPlanRecord> {
    const day = dayKey(now);
    const existing = await this.db.dailyStudyPlan.findUnique({ where: { dayKey: day } });
    if (existing) {
      const ids = idsOf(existing.senseIdsJson);
      if (ids.length) {
        const [senses, states, completedToday] = await Promise.all([
          this.db.lexicalSense.findMany({ where: { id: { in: ids } }, select: { id: true } }),
          this.db.fsrsState.findMany({ where: { lexicalSenseId: { in: ids } }, select: { lexicalSenseId: true } }),
          this.db.studyAttempt.findMany({ where: { dayKey: day, kind: 'new', lexicalSenseId: { in: ids } }, select: { lexicalSenseId: true } }),
        ]);
        const present = new Set(senses.map(item => item.id));
        const learned = new Set(states.map(item => item.lexicalSenseId));
        const completed = new Set(completedToday.map(item => item.lexicalSenseId));
        const remaining = ids.filter(id => present.has(id) && (!learned.has(id) || completed.has(id)));
        if (remaining.length !== ids.length) {
          const eligible = [...await this.ready()];
          const replacements = await this.db.lexicalSense.findMany({ where: { id: { in: eligible, notIn: ids }, fsrsStates: { none: {} } }, select: { id: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: ids.length - remaining.length });
          const corrected = [...remaining, ...replacements.map(item => item.id)];
          const changed = await this.db.dailyStudyPlan.updateMany({ where: { dayKey: day, senseIdsJson: existing.senseIdsJson }, data: { senseIdsJson: JSON.stringify(corrected) } });
          if (!changed.count) return this.ensure(now);
          if (!corrected.length) return this.ensure(now);
          return { ...existing, senseIdsJson: JSON.stringify(corrected) };
        }
        return existing;
      }
    }
    const ready = [...await this.ready()];
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.db.$transaction(async tx => {
          const current = await tx.dailyStudyPlan.findUnique({ where: { dayKey: day } });
          if (current && idsOf(current.senseIdsJson).length) return current;
          const [settings, previous, senses, states, assignments, completedToday] = await Promise.all([
            tx.dailyStudySettings.findUnique({ where: { id: 'local' } }),
            tx.dailyStudyPlan.findMany({ where: { dayKey: { lt: day } }, orderBy: { dayKey: 'asc' }, select: { senseIdsJson: true } }),
            tx.lexicalSense.findMany({ where: { id: { in: ready } }, select: { id: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] }),
            tx.fsrsState.findMany({ select: { lexicalSenseId: true } }),
            tx.clozeAssignment.findMany({ where: { status: 'ready', kind: 'new', exerciseId: { not: null }, lexicalSenseId: { in: ready } }, select: { lexicalSenseId: true }, orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }] }),
            tx.studyAttempt.findMany({ where: { dayKey: day, kind: 'new' }, select: { lexicalSenseId: true }, orderBy: [{ reviewedAt: 'asc' }, { eventId: 'asc' }] }),
          ]);
          const limit = current?.target ?? settings?.dailyLimit ?? 30;
          const available = new Set(senses.map(s => s.id));
          const scheduled = new Set(states.map(s => s.lexicalSenseId));
          const carry = previous.flatMap(plan => idsOf(plan.senseIdsJson)).filter(id => available.has(id) && !scheduled.has(id));
          const active = assignments.find(item => available.has(item.lexicalSenseId) && !scheduled.has(item.lexicalSenseId));
          const result = [...new Set([...completedToday.map(item => item.lexicalSenseId), ...(active ? [active.lexicalSenseId] : []), ...carry, ...senses.map(s => s.id).filter(id => !scheduled.has(id))])].slice(0, limit);
          if (current) {
            if (!result.length) return current;
            return tx.dailyStudyPlan.update({ where: { dayKey: day }, data: { senseIdsJson: JSON.stringify(result) } });
          }
          return tx.dailyStudyPlan.create({ data: { dayKey: day, target: limit, senseIdsJson: JSON.stringify(result) } });
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (attempt < 3 && error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) continue;
        throw error;
      }
    }
  }

  async summary(now = new Date()) {
    const today = await this.ensure(now);
    const [plans, attempts, settings] = await Promise.all([
      this.db.dailyStudyPlan.findMany({ where: { dayKey: { lte: today.dayKey } }, orderBy: { dayKey: 'asc' } }),
      this.db.studyAttempt.findMany({ where: { kind: 'new', dayKey: { lte: today.dayKey } }, select: { dayKey: true, lexicalSenseId: true } }),
      this.setting(),
    ]);
    const completedByDay = new Map<string, Set<string>>();
    for (const item of attempts) { if (!completedByDay.has(item.dayKey)) completedByDay.set(item.dayKey, new Set()); completedByDay.get(item.dayKey)!.add(item.lexicalSenseId); }
    let streak = 0, longest = 0, lastDay: string | null = null, historyIncomplete = false;
    for (const plan of plans) {
      if (lastDay && previousDay(plan.dayKey) !== lastDay) { streak = 0; historyIncomplete = true; }
      const ids = idsOf(plan.senseIdsJson), completed = completedByDay.get(plan.dayKey) ?? new Set<string>();
      if (ids.length && ids.every(id => completed.has(id))) { streak++; longest = Math.max(longest, streak); }
      else if (ids.length && plan.dayKey !== today.dayKey) streak = 0;
      lastDay = plan.dayKey;
    }
    const ids = idsOf(today.senseIdsJson), completed = completedByDay.get(today.dayKey) ?? new Set<string>();
    return { dayKey: today.dayKey, target: today.target, total: ids.length, completed: ids.filter(id => completed.has(id)).length, remainingIds: ids.filter(id => !completed.has(id)), currentStreak: streak, longestStreak: longest, historyIncomplete, dailyLimit: settings.dailyLimit };
  }
}
