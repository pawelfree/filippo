import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { REVIEW_SCHEDULER, type ReviewSchedulerPort } from '../review-scheduler/review-scheduler.port';
import { prismaUnitOfWork } from '../transactions/prisma-unit-of-work';
import { GRAMMAR_OBSERVATIONS, type GrammarObservationsPort } from '../profile/grammar-profile.port';
import { STUDY_SELECTION, type StudySelectionPort } from '../study/study-selection.port';
import { dayKey } from '../shared/study-day';
import { parseJson } from '../shared/json';
import { EXERCISE_VALIDATOR, type ExerciseValidatorPort } from '../exercise-catalog/exercise-validator.port';
import { MEANING_CATALOG, type MeaningCatalogPort } from '../meaning-catalog/meaning-catalog.port';
import { EXERCISE_CATALOG, type ExerciseCatalogPort, type ExerciseRecord } from '../exercise-catalog/exercise-catalog.port';
import type { Exercise } from '../exercise-generation/exercise.types';
import { ANSWER_EVALUATOR, type AnswerEvaluatorPort } from '../answer-evaluation/answer-evaluator.port';
import { ReviewGrade as Rating } from '../shared/review-rating';
import type { ClozeAssignmentPort, ClozeAnswerInput } from './cloze-assignment.port';

function pickExercise(valid: ExerciseRecord[], used: string[], last: { exerciseId: string; reviewedAt: Date } | null, kind: string, at: Date) {
  const sameDay = kind === 'due' && last && dayKey(last.reviewedAt) === dayKey(at);
  return (sameDay ? valid.find((row) => row.id === last.exerciseId) : undefined)
    ?? valid.find((row) => !used.includes(row.id) && !(kind === 'due' && row.id === last?.exerciseId))
    ?? valid.find((row) => row.id !== last?.exerciseId)
    ?? valid[0];
}
function publicExercise(exercise: Exercise) { const { success_checks_by_answer_key: _checks, ...visible } = exercise; return visible; }
@Injectable()
export class ClozeService implements ClozeAssignmentPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(REVIEW_SCHEDULER) private readonly scheduler: ReviewSchedulerPort,
    @Inject(STUDY_SELECTION) private readonly study: StudySelectionPort,
    @Inject(GRAMMAR_OBSERVATIONS) private readonly grammar: GrammarObservationsPort,
    @Inject(EXERCISE_CATALOG) private readonly exercises: ExerciseCatalogPort,
    @Inject(MEANING_CATALOG) private readonly meanings: MeaningCatalogPort,
    @Inject(EXERCISE_VALIDATOR) private readonly validator: ExerciseValidatorPort,
    @Inject(ANSWER_EVALUATOR) private readonly evaluator: AnswerEvaluatorPort) {}

  async create(modeInput: unknown = 'all') {
    if (!['all', 'review', 'new'].includes(String(modeInput))) throw new BadRequestException('Niepoprawny tryb nauki.');
    const mode = modeInput as 'all' | 'review' | 'new';
    const baseline = await this.scheduler.reviewSnapshot();
    const [selected] = await this.study.selectForCloze(1, mode, true);
    if (!selected) throw new BadRequestException('Nie ma teraz dostępnych znaczeń w wybranym trybie.');
    const id = selected.lexicalSenseId, at = new Date();
    const [rows, used, last] = await Promise.all([
      this.exercises.findBySenses([id]), this.exercises.usedForSenses([id]),
      this.prisma.clozeAttempt.findFirst({ where: { lexicalSenseId: id, reviewedAt: { lte: at } }, orderBy: [{ reviewedAt: 'desc' }, { eventId: 'desc' }] }),
    ]);
    if (rows.some((row) => Object.keys(parseJson<any>(row.contentJson, {}).answer_keys || {}).length > 1)) throw new ConflictException('Zapisane ćwiczenie ma wiele odpowiedzi i wymaga ręcznego rozstrzygnięcia.');
    const valid = rows.filter((row) => this.validator.valid(parseJson<Exercise>(row.contentJson, {} as Exercise), id, row.position));
    const current = pickExercise(valid, used, last, selected.kind, at);
    if (!current && rows.length) throw new ConflictException('Zapisane ćwiczenia dla tego znaczenia są niepoprawne.');
    if (!current) throw new ConflictException('Ćwiczenie nie jest jeszcze dostępne.');
    const assignment = await this.prisma.clozeAssignment.create({ data: {
      lexicalSenseId: id, exerciseId: current?.id, kind: selected.kind, status: current ? 'ready' : 'preparing', createdAt: at,
      reviewSnapshotJson: JSON.stringify(baseline.filter((review) => review.lexicalSenseId === id).map((review) => review.reviewEventId)),
    } });
    return this.get(assignment.id);
  }
  private superseded(row: { lexicalSenseId: string; reviewSnapshotJson: string }, reviews: Array<{ lexicalSenseId: string; reviewEventId: string }>) {
    const known = new Set(parseJson<string[]>(row.reviewSnapshotJson, []));
    return reviews.some((review) => review.lexicalSenseId === row.lexicalSenseId && !known.has(review.reviewEventId));
  }
  async active() {
    const [rows, reviews] = await Promise.all([
      this.prisma.clozeAssignment.findMany({ where: { status: { in: ['preparing', 'ready', 'failed'] } }, include: { generationJob: true }, orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }] }),
      this.scheduler.reviewSnapshot(),
    ]);
    for (const row of rows) {
      if (this.superseded(row, reviews)) continue;
      if (row.status === 'preparing' || row.status === 'failed') {
        const resolved = await this.get(row.id);
        if (resolved.finished) continue;
        return { id: row.id, status: resolved.status, updatedAt: row.updatedAt };
      }
      return { id: row.id, status: row.status, updatedAt: row.updatedAt };
    }
    return null;
  }
  async get(id: string) {
    let row = await this.prisma.clozeAssignment.findUnique({ where: { id }, include: { generationJob: true } });
    if (!row) throw new NotFoundException('Nie znaleziono ćwiczenia.');
    if ((row.status === 'failed' || row.status === 'preparing') && this.superseded(row, await this.scheduler.reviewSnapshot())) {
      return { id, status: 'ready', generation: { processed: 0, total: 0 }, failures: {}, failureLabels: {}, finished: true, current: null };
    }
    if (row.status === 'failed' || row.status === 'preparing') {
      const [rows, used, last] = await Promise.all([
        this.exercises.findBySenses([row.lexicalSenseId]), this.exercises.usedForSenses([row.lexicalSenseId]),
        this.prisma.clozeAttempt.findFirst({ where: { lexicalSenseId: row.lexicalSenseId, reviewedAt: { lte: row.createdAt } }, orderBy: [{ reviewedAt: 'desc' }, { eventId: 'desc' }] }),
      ]);
      const valid = rows.filter((item) => this.validator.valid(parseJson<Exercise>(item.contentJson, {} as Exercise), row!.lexicalSenseId, item.position));
      const available = pickExercise(valid, used, last, row.kind, row.createdAt);
      if (available) {
        await this.prisma.clozeAssignment.updateMany({ where: { id, status: { in: ['preparing', 'failed'] }, exerciseId: null }, data: { exerciseId: available.id, status: 'ready' } });
        row = await this.prisma.clozeAssignment.findUnique({ where: { id }, include: { generationJob: true } });
        if (!row) throw new NotFoundException('Nie znaleziono ćwiczenia.');
      }
      if (!available) return { id, status: 'ready', generation: { processed: 0, total: 0 }, failures: {}, failureLabels: {}, finished: true, current: null };
    }
    const job = row.generationJob, failures = row.status === 'ready' || row.status === 'answered' ? {} : parseJson<Record<string, string>>(job?.failuresJson || '{}', {});
    const senses = Object.keys(failures).length ? await this.meanings.studyMeanings([row.lexicalSenseId]) : [];
    const labels = Object.fromEntries(senses.map((sense) => [sense.id, `${sense.lexicalItem} — ${sense.definition}`]));
    const status = row.status === 'preparing' ? (job?.status === 'running' ? 'running' : 'queued') : row.status === 'answered' ? 'ready' : row.status;
    const base = { id, status,
      generation: { processed: job?.processed ?? 0, total: job?.total ?? 1 }, failures, failureLabels: labels, finished: row.status === 'answered' };
    if (row.status !== 'ready' || !row.exerciseId) return { ...base, current: null };
    const exerciseRow = (await this.exercises.findBySenses([row.lexicalSenseId])).find((item) => item.id === row.exerciseId);
    if (!exerciseRow) throw new ConflictException('Nie znaleziono przydzielonego ćwiczenia.');
    const exercise = parseJson<Exercise>(exerciseRow.contentJson, {} as Exercise);
    if (!this.validator.valid(exercise, row.lexicalSenseId, exerciseRow.position)) throw new ConflictException('Przydzielone ćwiczenie jest niepoprawne.');
    const [meaning] = await this.meanings.studyMeanings([row.lexicalSenseId]);
    const details = parseJson<Record<string, unknown> | null>(meaning?.detailsJson || '', null);
    const meaningPl = typeof details?.definition_pl === 'string' && details.definition_pl.trim() ? details.definition_pl.trim() : null;
    return { ...base, current: { kind: row.kind, exerciseId: row.exerciseId, meaningPl, exercise: publicExercise(exercise) } };
  }
  async retry(id: string) {
    const current = await this.get(id);
    const row = await this.prisma.clozeAssignment.findUnique({ where: { id } });
    if (!row || row.status === 'answered' || this.superseded(row, await this.scheduler.reviewSnapshot())) throw new ConflictException('To znaczenie zostało już ocenione.');
    if (row.status === 'ready') return current;
    await this.prisma.$transaction(async (tx) => {
      const assignment = await tx.clozeAssignment.findUnique({ where: { id }, include: { generationJob: true } });
      if (!assignment || !assignment.generationJob) throw new NotFoundException('Nie znaleziono zlecenia.');
      if (assignment.status !== 'failed') throw new ConflictException('Nie można ponowić tego zlecenia.');
      await tx.clozeAssignment.update({ where: { id }, data: { status: 'preparing' } });
      await tx.exerciseGenerationJob.update({ where: { id: assignment.generationJob.id }, data: { status: 'queued', failuresJson: '{}', processed: 0 } });
    });
    return this.get(id);
  }
  async generationJobs() {
    const [jobs, batches] = await Promise.all([
      this.prisma.exerciseGenerationJob.findMany({ where: { status: { not: 'archived_failed' } }, orderBy: { createdAt: 'desc' }, take: 20 }),
      this.prisma.backgroundExerciseBatch.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
    ]);
    const combined = [...jobs.map((job) => ({ job, background: false })), ...batches.map((job) => ({ job, background: true }))].sort((a, b) => b.job.createdAt.getTime() - a.job.createdAt.getTime()).slice(0, 20);
    return Promise.all(combined.map(async ({ job, background }) => {
      const failures = parseJson<Record<string, string>>(job.failuresJson, {});
      const ids = parseJson<string[]>(job.lexicalSenseIdsJson, []);
      const senses = Object.keys(failures).length ? await this.meanings.studyMeanings(ids) : [];
      const completedWithErrors = background && job.status === 'failed' && job.processed === job.total && Object.keys(failures).some((key) => /:\d+$/.test(key));
      return { id: job.id, status: completedWithErrors ? 'partial' : job.status, createdAt: job.createdAt, generation: { processed: job.processed, total: job.total }, failures, failureLabels: Object.fromEntries(senses.map((s) => [s.id, `${s.lexicalItem} — ${s.definition}`])) };
    }));
  }
  async backgroundErrors() {
    const rows = await this.prisma.backgroundExerciseBatch.findMany({ where: { failuresJson: { not: '{}' }, updatedAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], take: 10, select: { id: true, updatedAt: true } });
    return rows.map((row) => ({ id: `${row.id}:${row.updatedAt.toISOString()}` }));
  }
  async resetExerciseUsage() { return { cleared: await this.exercises.resetUsage() }; }
  async answer(id: string, body: ClozeAnswerInput) {
    const { eventId, responses, rating: grade, mistakeCount } = body || {};
    if (typeof eventId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId)
      || !responses || typeof responses !== 'object' || Array.isArray(responses) || Object.values(responses).some((value) => typeof value !== 'string' || value.length > 200)
      || (grade !== undefined && ![1, 2, 3, 4].includes(grade as number)) || (mistakeCount !== undefined && (!Number.isSafeInteger(mistakeCount) || (mistakeCount as number) < 0))) throw new BadRequestException('Niepoprawna odpowiedź.');
    const values = responses as Record<string, string>;
    await this.scheduler.prepare();
    let accepted: { correct: boolean; rating: number; kind: string; sentence: string; exercise: ReturnType<typeof publicExercise> } | undefined;
    for (let retry = 0; retry < 3; retry++) {
      try {
        accepted = await this.prisma.$transaction(async (tx) => {
      const unit = prismaUnitOfWork(tx);
      const prior = await tx.clozeAttempt.findUnique({ where: { eventId } });
      if (prior) {
        if (prior.assignmentId !== id || prior.responseJson !== JSON.stringify(values) || (grade !== undefined && prior.rating !== grade) || (prior.mistakeCount !== null && prior.mistakeCount !== mistakeCount)) throw new ConflictException('Identyfikator odpowiedzi został użyty z innymi danymi.');
        const row = await this.exercises.findById(unit, prior.exerciseId);
        if (!row) throw new ConflictException('Nie znaleziono ćwiczenia.');
        const exercise = parseJson<Exercise>(row.contentJson, {} as Exercise);
        const attempt = await tx.studyAttempt.findUnique({ where: { eventId }, select: { kind: true } });
        return { correct: prior.correct, rating: prior.rating, kind: attempt?.kind ?? 'due', sentence: this.evaluator.evaluate(exercise, values).sentence, exercise: publicExercise(exercise) };
      }
      const assignment = await tx.clozeAssignment.findUnique({ where: { id } });
      if (!assignment || assignment.status !== 'ready' || !assignment.exerciseId) throw new ConflictException('Ćwiczenie nie jest gotowe lub zostało już ocenione.');
      const row = await this.exercises.findById(unit, assignment.exerciseId);
      if (!row) throw new ConflictException('Nie znaleziono ćwiczenia.');
      const exercise = parseJson<Exercise>(row.contentJson, {} as Exercise);
      if (!this.validator.valid(exercise, assignment.lexicalSenseId, row.position) || Object.keys(values).length !== exercise.gaps.length || exercise.gaps.some((gap) => !(gap in values))) throw new BadRequestException('Odpowiedź nie pasuje do luk ćwiczenia.');
      if (await this.scheduler.hasNewReview(unit, assignment.lexicalSenseId, parseJson(assignment.reviewSnapshotJson, []), assignment.createdAt)) throw new ConflictException('To znaczenie zostało już ocenione.');
      const correct = this.evaluator.evaluate(exercise, values).correct;
      const rating = grade === undefined ? (correct ? Rating.Easy : Rating.Again) : grade as 1 | 2 | 3 | 4;
      const reviewedAt = new Date(), reviewId = `cloze:${eventId}`;
      await this.scheduler.applyReview(unit, { reviewEventId: reviewId, lexicalSenseId: assignment.lexicalSenseId, rating, reviewedAt });
      const earlier = await tx.clozeAttempt.findMany({ where: { exerciseId: row.id }, select: { reviewedAt: true } });
      if (!earlier.some((item) => dayKey(item.reviewedAt) === dayKey(reviewedAt)) && mistakeCount !== undefined) await this.grammar.record(unit, { eventId, taxonomyNodeId: exercise.primary_grammar_target.taxonomy_node_id, correct, mistakeCount: mistakeCount as number, observedAt: reviewedAt });
      await tx.studyAttempt.create({ data: { eventId, lexicalSenseId: assignment.lexicalSenseId, presentationToken: `cloze:${id}`, kind: assignment.kind, rating, reviewedAt, dayKey: dayKey(reviewedAt), fsrsReviewEventId: reviewId } });
      await tx.clozeAttempt.create({ data: { eventId, assignmentId: id, lexicalSenseId: assignment.lexicalSenseId, exerciseId: row.id, responseJson: JSON.stringify(values), correct, rating, mistakeCount: mistakeCount as number | undefined, reviewedAt } });
      await this.exercises.markUsed(unit, row.id, reviewedAt);
      const changed = await tx.clozeAssignment.updateMany({ where: { id, status: 'ready' }, data: { status: 'answered' } });
      if (!changed.count) throw new ConflictException('Ćwiczenie zostało już ocenione.');
      return { correct, rating, kind: assignment.kind, sentence: this.evaluator.evaluate(exercise, values).sentence, exercise: publicExercise(exercise) };
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        break;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) {
          if (retry < 2) continue;
          throw new ConflictException('Stan ćwiczenia zmienił się podczas zapisu.');
        }
        throw error;
      }
    }
    if (!accepted) throw new ConflictException('Nie udało się zapisać odpowiedzi.');
    return { accepted, ...(await this.get(id)) };
  }
}
