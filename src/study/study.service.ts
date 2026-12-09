import { createHash } from 'node:crypto';
import type { StudySessionPort } from './study-session.port';
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type StudyAttempt } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { REVIEW_SCHEDULER, type ReviewSchedulerPort, type ReviewRating, type ScheduledState } from '../review-scheduler/review-scheduler.port';
import { MEANING_CATALOG, type MeaningCatalogPort, type StudyMeaning } from '../meaning-catalog/meaning-catalog.port';
import { EXERCISE_CATALOG, type ExerciseCatalogPort } from '../exercise-catalog/exercise-catalog.port';
import { CLOZE_RESET, type ClozeResetPort } from '../cloze/cloze-reset.port';
import { prismaUnitOfWork } from '../transactions/prisma-unit-of-work';
import { ReviewGrade as Rating } from '../shared/review-rating';
import { dayKey } from '../shared/study-day';

type StudyDb = PrismaService | Prisma.TransactionClient;
type Kind = 'due' | 'reinforcement' | 'new';
function awaitsReinforcement(attempt: StudyAttempt): boolean {
  return attempt.rating === Rating.Again && (attempt.kind !== 'reinforcement' || attempt.presentationToken.startsWith('cloze:'));
}
type ClozeSelection = 'all' | 'review' | 'new';
type Counts = { dueCount: number; reinforcementCount: number; newCount: number; nextDueAt: Date | null };
type Candidate = { lexicalSenseId: string; sense: Record<string, unknown>; kind: Kind; presentationToken: string };
type Next = Counts & { candidate: Candidate | null };

export { dayKey } from '../shared/study-day';

function token(id: string, kind: Kind, version: number | null, lastEventId: string | null, day: string, configRevision: number): string {
  return createHash('sha256').update(JSON.stringify([id, kind, version, lastEventId, day, configRevision])).digest('hex');
}

function publicSense(sense: StudyMeaning): Record<string, unknown> {
  let details: Record<string, unknown> | null = null;
  if (sense.detailsJson) {
    try {
      const parsed: unknown = JSON.parse(sense.detailsJson);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) details = parsed as Record<string, unknown>;
    } catch { /* An older record still has its basic fields. */ }
  }
  return { id: sense.id, lexical_item_it: sense.lexicalItem, definition_it: sense.definition, details };
}

@Injectable()
export class StudyService implements StudySessionPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService, @Inject(REVIEW_SCHEDULER) private readonly scheduler: ReviewSchedulerPort, @Inject(MEANING_CATALOG) private readonly meanings: MeaningCatalogPort, @Inject(CLOZE_RESET) private readonly clozeReset: ClozeResetPort, @Inject(EXERCISE_CATALOG) private readonly exercises: ExerciseCatalogPort) {}

  private async todayAttempts(db: StudyDb, day: string): Promise<{ latest: Map<string, StudyAttempt>; formalKind: Map<string, Kind> }> {
    const attempts = await db.studyAttempt.findMany({ where: { dayKey: day }, orderBy: [{ reviewedAt: 'desc' }, { eventId: 'desc' }] });
    const latest = new Map<string, StudyAttempt>();
    const formalKind = new Map<string, Kind>();
    for (const attempt of attempts) {
      if (!latest.has(attempt.lexicalSenseId)) latest.set(attempt.lexicalSenseId, attempt);
      if (attempt.kind !== 'reinforcement' && !formalKind.has(attempt.lexicalSenseId)) formalKind.set(attempt.lexicalSenseId, attempt.kind as Kind);
    }
    return { latest, formalKind };
  }

  private async snapshot(db: StudyDb, now: Date, excluded: ReadonlySet<string> = new Set(), selection: ClozeSelection = 'all'): Promise<Next> {
    const day = dayKey(now);
    const unit = db === this.prisma ? undefined : prismaUnitOfWork(db);
    const [due, future, scheduled, today, revision] = await Promise.all([
      this.scheduler.due(now, [...excluded], unit), this.scheduler.futureDue(now, unit),
      this.scheduler.allScheduled(unit), this.todayAttempts(db, day), this.scheduler.revision(unit),
    ]);
    await this.scheduler.assertComplete(unit);
    const dueIds = new Set(due.map((state) => state.lexicalSenseId));
    const pending = [...today.latest.values()].filter((attempt) => awaitsReinforcement(attempt) && !dueIds.has(attempt.lexicalSenseId) && !excluded.has(attempt.lexicalSenseId)).sort((a, b) => a.reviewedAt.getTime() - b.reviewedAt.getTime() || a.eventId.localeCompare(b.eventId));
    const pendingStates = pending.length ? await this.scheduler.states(pending.map((item) => item.lexicalSenseId), unit) : [];
    const pendingById = new Map(pendingStates.map((state) => [state.lexicalSenseId, state]));
    const reinforcement = pending.filter((attempt) => pendingById.has(attempt.lexicalSenseId));
    const dueReinforcement = reinforcement.filter((attempt) => today.formalKind.get(attempt.lexicalSenseId) === 'due');
    const newReinforcement = reinforcement.filter((attempt) => today.formalKind.get(attempt.lexicalSenseId) !== 'due');
    const newCount = Math.max(0, await this.meanings.count(unit) - new Set(scheduled).size);
    const newSense = selection === 'review' || (selection === 'all' && (due.length || dueReinforcement.length)) ? null : await this.meanings.nextNewMeaning(scheduled, [...excluded], unit);
    const selectedReinforcement = selection === 'new' ? null : dueReinforcement[0] ?? (newSense && selection === 'all' ? null : newReinforcement[0]);
    const selectedState = selection !== 'new' && due[0] ? due[0] : selectedReinforcement ? pendingById.get(selectedReinforcement.lexicalSenseId)! : null;
    const selectedSense = selectedState ? (await this.meanings.studyMeanings([selectedState.lexicalSenseId], unit))[0] : newSense;
    const selected = selectedSense ? { kind: (selection !== 'new' && due[0] ? 'due' : selectedReinforcement ? 'reinforcement' : 'new') as Kind, sense: selectedSense, state: selectedState } : null;
    if (selected?.state) await this.scheduler.validateState(selected.state.lexicalSenseId, unit);
    return {
      dueCount: due.length, reinforcementCount: reinforcement.length, newCount, nextDueAt: future,
      candidate: selected ? {
        lexicalSenseId: selected.sense.id, sense: publicSense(selected.sense), kind: selected.kind,
        presentationToken: token(selected.sense.id, selected.kind, selected.state?.version ?? null, today.latest.get(selected.sense.id)?.eventId ?? null, day, revision),
      } : null,
    };
  }

  async overview(): Promise<Counts> {
    await this.scheduler.prepare();
    const { candidate: _candidate, ...counts } = await this.snapshot(this.prisma, new Date());
    return counts;
  }

  async next(): Promise<Next> { await this.scheduler.prepare(); return this.snapshot(this.prisma, new Date()); }

  async selectForCloze(limit: number, selection: ClozeSelection = 'all'): Promise<Array<{ lexicalSenseId: string; kind: Kind }>> {
    await this.scheduler.prepare();
    const selected: Array<{ lexicalSenseId: string; kind: Kind }> = [];
    const excluded = new Set<string>();
    const now = new Date();
    while (selected.length < limit) {
      const candidate = (await this.snapshot(this.prisma, now, excluded, selection)).candidate;
      if (!candidate) break;
      selected.push({ lexicalSenseId: candidate.lexicalSenseId, kind: candidate.kind });
      excluded.add(candidate.lexicalSenseId);
    }
    return selected;
  }

  async reset(): Promise<Counts> {
    await this.scheduler.prepare();
    await this.prisma.$transaction(async (tx) => {
      const unit = prismaUnitOfWork(tx);
      await this.clozeReset.clear(unit);
      await this.exercises.resetUsage(unit);
      await tx.studyAttempt.deleteMany();
      await this.scheduler.reset(unit);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return this.overview();
  }

  private async currentCandidate(db: StudyDb, id: string, now: Date): Promise<{ kind: Kind; state: ScheduledState | null; lastEventId: string | null }> {
    const unit = db === this.prisma ? undefined : prismaUnitOfWork(db);
    if (!(await this.meanings.studyMeanings([id], unit)).length) throw new NotFoundException('Nie znaleziono LexicalSense.');
    const [state, last] = await Promise.all([
      this.scheduler.state(id, unit),
      db.studyAttempt.findFirst({ where: { lexicalSenseId: id, dayKey: dayKey(now) }, orderBy: [{ reviewedAt: 'desc' }, { eventId: 'desc' }] }),
    ]);
    const kind: Kind = !state ? 'new' : state.dueAt <= now ? 'due' : last && awaitsReinforcement(last) ? 'reinforcement' : 'new';
    if (state && kind === 'new') throw new ConflictException('To znaczenie nie jest jeszcze dostępne do oceny.');
    return { kind, state, lastEventId: last?.eventId ?? null };
  }

  async record(body: { eventId?: unknown; lexicalSenseId?: unknown; presentationToken?: unknown; rating?: unknown }): Promise<Next & { accepted: { eventId: string; kind: Kind; rating: number; reviewedAt: Date } }> {
    const { eventId, lexicalSenseId: id, presentationToken, rating } = body ?? {};
    if (typeof eventId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId) || typeof id !== 'string' || !id.trim() || typeof presentationToken !== 'string' || !/^[0-9a-f]{64}$/.test(presentationToken) || ![Rating.Again, Rating.Hard, Rating.Good, Rating.Easy].includes(rating as ReviewRating)) throw new BadRequestException('Niepoprawna ocena nauki.');
    await this.scheduler.prepare();
    for (let retry = 0; retry < 3; retry += 1) {
      try {
        const accepted = await this.prisma.$transaction(async (tx) => {
          const existing = await tx.studyAttempt.findUnique({ where: { eventId } });
          if (existing) {
            if (existing.lexicalSenseId !== id || existing.rating !== rating || existing.presentationToken !== presentationToken) throw new ConflictException('Identyfikator zdarzenia użyto dla innej oceny.');
            return { eventId, kind: existing.kind as Kind, rating: existing.rating, reviewedAt: existing.reviewedAt };
          }
          const now = new Date();
          const current = await this.currentCandidate(tx, id, now);
          const day = dayKey(now);
          const revision = await this.scheduler.revision(prismaUnitOfWork(tx));
          const expected = token(id, current.kind, current.state?.version ?? null, current.lastEventId, day, revision);
          const promoted = current.kind === 'due' && current.state && presentationToken === token(id, 'reinforcement', current.state.version, current.lastEventId, day, revision);
          if (presentationToken !== expected && !promoted) throw new ConflictException('Wyświetlone znaczenie jest nieaktualne.');
          const highestPriority = (await this.snapshot(tx, now)).candidate;
          if (highestPriority?.lexicalSenseId !== id) throw new ConflictException('Kolejka nauki zmieniła się.');
          const kind = current.kind;
          const fsrsReviewEventId = kind === 'reinforcement' ? null : `study:${eventId}`;
          if (fsrsReviewEventId) await this.scheduler.applyReview(prismaUnitOfWork(tx), { reviewEventId: fsrsReviewEventId, lexicalSenseId: id, rating: rating as ReviewRating, reviewedAt: now });
          await tx.studyAttempt.create({ data: { eventId, lexicalSenseId: id, presentationToken, kind, rating: rating as number, reviewedAt: now, dayKey: day, fsrsReviewEventId } });
          return { eventId, kind, rating: rating as number, reviewedAt: now };
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        return { ...(await this.next()), accepted };
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) {
          if (retry < 2) continue;
          throw new ConflictException({ message: 'Stan nauki zmienił się podczas zapisu.', current: await this.next() });
        }
        if (error instanceof ConflictException) throw new ConflictException({ message: error.message, current: await this.next() });
        throw error;
      }
    }
    throw new ConflictException('Nie udało się zapisać oceny.');
  }
}
