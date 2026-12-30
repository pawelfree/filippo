import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { REVIEW_SCHEDULER, type ReviewSchedulerPort, type ReviewSnapshot } from '../review-scheduler/review-scheduler.port';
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
import { randomUUID } from 'node:crypto';
import { enqueueTask } from '../background-tasks/task-outbox';
import { publishPending } from '../background-tasks/publish-pending';
import { verifiedExercise } from '../exercise-catalog/verification-eligibility';

function pickExercise(valid: ExerciseRecord[], used: string[], last: { exerciseId: string; reviewedAt: Date; successfulDays: number } | null, kind: string, at: Date) {
  const current = last && valid.find((row) => row.id === last.exerciseId);
  if (current && (dayKey(last.reviewedAt) === dayKey(at) || last.successfulDays < 3)) return current;
  return valid.find((row) => !used.includes(row.id));
}
function publicExercise(exercise: Exercise) { const { success_checks_by_answer_key: _checks, ...visible } = exercise; return visible; }
function polishMeaning(detailsJson?: string | null) {
  const details = parseJson<Record<string, unknown> | null>(detailsJson || '', null);
  return typeof details?.definition_pl === 'string' && details.definition_pl.trim() ? details.definition_pl.trim() : null;
}
function polishEquivalents(detailsJson?: string | null): string[] {
  const details = parseJson<Record<string, unknown> | null>(detailsJson || '', null);
  return Array.isArray(details?.glosses_pl) ? details.glosses_pl.filter((value): value is string => typeof value === 'string' && !!value.trim()).map((value) => value.trim()) : [];
}
type AcceptedAnswer = { correct: boolean; rating: number; kind: string; sentence: string; exercise: ReturnType<typeof publicExercise> };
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
    const result = await this.createNext(mode);
    if (!result) throw new BadRequestException('Nie ma teraz dostępnych znaczeń w wybranym trybie.');
    return result;
  }
  private async createNext(mode: 'all' | 'review' | 'new', assignmentId?: string) {
    const at = new Date();
    const selected = await this.study.nextClozeCandidate(mode, at, assignmentId);
    if (assignmentId && selected.existing) return this.get(assignmentId);
    if (!selected.candidate) return null;
    const { lexicalSenseId: id, lexicalItem, kind, exercises: rows, used, last, reviewSnapshot, detailsJson } = selected.candidate;
    if (rows.some((row) => Object.keys(parseJson<any>(row.contentJson, {}).answer_keys || {}).length > 1)) throw new ConflictException('Zapisane ćwiczenie ma wiele odpowiedzi i wymaga ręcznego rozstrzygnięcia.');
    const valid = rows.filter((row) => this.validator.valid(parseJson<Exercise>(row.contentJson, {} as Exercise), id, row.position));
    const current = pickExercise(valid, used, last, kind, at);
    if (!current && rows.length) throw new ConflictException('Zapisane ćwiczenia dla tego znaczenia są niepoprawne.');
    if (!current) throw new ConflictException('Ćwiczenie nie jest jeszcze dostępne.');
    let assignment: { id: string };
    try { assignment = await this.prisma.clozeAssignment.create({ data: {
        ...(assignmentId ? { id: assignmentId } : {}), lexicalSenseId: id, exerciseId: current.id, kind, status: 'ready', createdAt: at,
        reviewSnapshotJson: JSON.stringify(reviewSnapshot),
      } }); } catch (error) {
      if (assignmentId && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return this.get(assignmentId);
      throw error;
    }
    const exercise = parseJson<Exercise>(current.contentJson, {} as Exercise);
    return { id: assignment.id, status: 'ready', generation: { processed: 0, total: 1 }, failures: {}, failureLabels: {}, finished: false,
      current: { kind, exerciseId: current.id, lexicalItem, meaningPl: polishMeaning(detailsJson), glossesPl: polishEquivalents(detailsJson), exercise: publicExercise(exercise) } };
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
      const resolved = await this.get(row.id);
      if (resolved.finished) continue;
      return { id: row.id, status: resolved.status, kind: row.kind, updatedAt: row.updatedAt };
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
      const [rows, used] = await Promise.all([
        this.exercises.findVerifiedBySenses([row.lexicalSenseId]), this.exercises.usedForSenses([row.lexicalSenseId]),
      ]);
      const valid = rows.filter((item) => this.validator.valid(parseJson<Exercise>(item.contentJson, {} as Exercise), row!.lexicalSenseId, item.position));
      const available = valid.find((exercise) => !used.includes(exercise.id));
      if (available) {
        await this.prisma.clozeAssignment.updateMany({ where: { id, status: { in: ['preparing', 'failed'] }, exerciseId: null }, data: { exerciseId: available.id, status: 'ready' } });
        row = await this.prisma.clozeAssignment.findUnique({ where: { id }, include: { generationJob: true } });
        if (!row) throw new NotFoundException('Nie znaleziono ćwiczenia.');
      }
      if (!available && row.status === 'preparing' && (!row.generationJob || row.generationJob.status === 'ready')) return { id, status: 'queued', generation: { processed: row.generationJob?.processed ?? 0, total: row.generationJob?.total ?? 1 }, failures: {}, failureLabels: {}, finished: false, current: null };
      if (!available) return { id, status: 'ready', generation: { processed: 0, total: 0 }, failures: {}, failureLabels: {}, finished: true, current: null };
    }
    const job = row.generationJob, failures = row.status === 'ready' || row.status === 'answered' ? {} : parseJson<Record<string, string>>(job?.failuresJson || '{}', {});
    const senses = Object.keys(failures).length ? await this.meanings.studyMeanings([row.lexicalSenseId]) : [];
    const labels = Object.fromEntries(senses.map((sense) => [sense.id, `${sense.lexicalItem} — ${sense.definition}`]));
    const status = row.status === 'preparing' ? (job?.status === 'running' ? 'running' : 'queued') : row.status === 'answered' ? 'ready' : row.status;
    const base = { id, status,
      generation: { processed: job?.processed ?? 0, total: job?.total ?? 1 }, failures, failureLabels: labels, finished: row.status === 'answered' };
    if (row.status !== 'ready' || !row.exerciseId) return { ...base, current: null };
    const exerciseRow = (await this.exercises.findVerifiedBySenses([row.lexicalSenseId])).find((item) => item.id === row.exerciseId);
    if (!exerciseRow) return { ...base, status: 'queued', current: null };
    const exercise = parseJson<Exercise>(exerciseRow.contentJson, {} as Exercise);
    if (!this.validator.valid(exercise, row.lexicalSenseId, exerciseRow.position)) throw new ConflictException('Przydzielone ćwiczenie jest niepoprawne.');
    const [meaning] = await this.meanings.studyMeanings([row.lexicalSenseId]);
    const meaningPl = polishMeaning(meaning?.detailsJson);
    return { ...base, current: { kind: row.kind, exerciseId: row.exerciseId, lexicalItem: meaning?.lexicalItem ?? '', meaningPl, glossesPl: polishEquivalents(meaning?.detailsJson), exercise: publicExercise(exercise) } };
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
      await tx.exerciseGenerationJob.update({ where: { id: assignment.generationJob.id }, data: { status: 'queued', failuresJson: '{}', processed: 0, responseId: null, leaseToken: null, leaseUntil: null } });
      await enqueueTask(tx, 'exercise', assignment.generationJob.id, `retry-${randomUUID()}`);
    });
    await publishPending(this.prisma);
    return this.get(id);
  }
  async startBackgroundGeneration(): Promise<{ queued: true }> {
    await this.prisma.$transaction(async tx => {
      await enqueueTask(tx, 'exercise-scan', `manual:${randomUUID()}`, `manual-${Date.now()}`);
    });
    await publishPending(this.prisma);
    return { queued: true };
  }
  async generationJobs() {
    const [jobs, batches] = await Promise.all([
      this.prisma.exerciseGenerationJob.findMany({ where: { status: { not: 'archived_failed' } }, orderBy: { createdAt: 'desc' }, take: 20 }),
      this.prisma.backgroundExerciseBatch.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }),
    ]);
    const combined = [...jobs.map((job) => ({ job, background: false })), ...batches.map((job) => ({ job, background: true }))].sort((a, b) => b.job.createdAt.getTime() - a.job.createdAt.getTime()).slice(0, 20);
    const allIds = [...new Set(combined.flatMap(({ job }) => parseJson<string[]>(job.lexicalSenseIdsJson, [])))];
    const senses = allIds.length ? await this.meanings.studyMeanings(allIds) : [];
    const labels = new Map(senses.map((sense) => [sense.id, `${sense.lexicalItem} — ${sense.definition}`]));
    return combined.map(({ job, background }) => {
      const failures = parseJson<Record<string, string>>(job.failuresJson, {});
      const ids = parseJson<string[]>(job.lexicalSenseIdsJson, []);
      const completedWithErrors = background && job.status === 'failed' && job.processed === job.total && Object.keys(failures).some((key) => /:\d+$/.test(key));
      return { id: job.id, items: ids.map(id => labels.get(id) || id), status: completedWithErrors ? 'partial' : job.status, createdAt: job.createdAt, generation: { processed: job.processed, total: job.total }, failures, failureLabels: Object.fromEntries(ids.filter(id => labels.has(id)).map(id => [id, labels.get(id)])) };
    });
  }
  async backgroundErrors() {
    const rows = await this.prisma.backgroundExerciseBatch.findMany({ where: { failuresJson: { not: '{}' }, updatedAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], take: 10, select: { id: true, updatedAt: true } });
    return rows.map((row) => ({ id: `${row.id}:${row.updatedAt.toISOString()}` }));
  }
  async resetExerciseUsage() { return { cleared: await this.exercises.resetUsage() }; }
  async answer(id: string, body: ClozeAnswerInput) {
    const { eventId, responses, rating: grade, mistakeCount, advance, advanceMode } = body || {};
    if (typeof eventId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(eventId)
      || !responses || typeof responses !== 'object' || Array.isArray(responses) || Object.values(responses).some((value) => typeof value !== 'string' || value.length > 200)
      || (grade !== undefined && ![1, 2, 3, 4].includes(grade as number)) || (mistakeCount !== undefined && (!Number.isSafeInteger(mistakeCount) || (mistakeCount as number) < 0))
      || (advance !== undefined && typeof advance !== 'boolean') || (advanceMode !== undefined && !['all', 'review'].includes(String(advanceMode)))) throw new BadRequestException('Niepoprawna odpowiedź.');
    const submittedAt = new Date();
    const assignmentType = await this.prisma.clozeAssignment.findUnique({ where: { id }, select: { kind: true } });
    if (assignmentType?.kind === 'new') await this.study.ensureDailyPlan(submittedAt);
    const values = responses as Record<string, string>;
    let completed: { accepted: AcceptedAnswer; generation: { processed: number; total: number } } | undefined;
    for (let retry = 0; retry < 3; retry++) {
      try {
        completed = await this.prisma.$transaction(async (tx) => {
      const schema = new URL(process.env.DATABASE_URL!).searchParams.get('schema') || 'public';
      const table = (name: string) => Prisma.raw(`"${schema.replace(/"/g, '""')}"."${name}"`);
      const [context] = await tx.$queryRaw<Array<{
        priorId: string | null; priorAssignmentId: string | null; priorResponse: string | null; priorRating: number | null; priorMistakes: number | null; priorCorrect: boolean | null; priorKind: string | null;
        assignmentId: string | null; lexicalSenseId: string | null; exerciseId: string | null; assignmentStatus: string | null; assignmentKind: string | null; snapshot: string | null; createdAt: Date | null;
        contentJson: string | null; position: number | null; exerciseSenseId: string | null; exerciseVerified: boolean; meaningExists: boolean; reviews: string[]; recentReview: boolean; earlierTimes: number[];
        fsrsReview: ReviewSnapshot['review']; fsrsReviewTime: number | null; fsrsConfig: ReviewSnapshot['config']; fsrsState: ReviewSnapshot['state']; fsrsDue: number | null; fsrsLast: number | null; otherState: boolean; jobProcessed: number | null; jobTotal: number | null;
      }>>(Prisma.sql`SELECT prior."eventId" AS "priorId", prior."assignmentId" AS "priorAssignmentId", prior."responseJson" AS "priorResponse", prior.rating AS "priorRating", prior."mistakeCount" AS "priorMistakes", prior.correct AS "priorCorrect",
        prior_study.kind AS "priorKind", job.processed AS "jobProcessed", job.total AS "jobTotal",
        assignment.id AS "assignmentId", assignment."lexicalSenseId", assignment."exerciseId", assignment.status AS "assignmentStatus", assignment.kind AS "assignmentKind", assignment."reviewSnapshotJson" AS snapshot, assignment."createdAt",
        exercise."contentJson", exercise.position, exercise."lexicalSenseId" AS "exerciseSenseId",
        EXISTS(SELECT 1 FROM ${table('ClozeExercise')} e WHERE e.id = assignment."exerciseId" AND ${verifiedExercise(table)}) AS "exerciseVerified",
        EXISTS(SELECT 1 FROM ${table('LexicalSense')} AS meaning WHERE meaning.id = assignment."lexicalSenseId") AS "meaningExists",
        ARRAY(SELECT r."reviewEventId" FROM ${table('FsrsReview')} AS r WHERE r."lexicalSenseId" = assignment."lexicalSenseId") AS reviews,
        EXISTS(SELECT 1 FROM ${table('FsrsReview')} AS r WHERE r."lexicalSenseId" = assignment."lexicalSenseId" AND r."createdAt" >= assignment."createdAt") AS "recentReview",
        COALESCE((SELECT json_agg((EXTRACT(EPOCH FROM a."reviewedAt") * 1000)::float8) FROM ${table('ClozeAttempt')} AS a WHERE a."exerciseId" = exercise.id), '[]'::json) AS "earlierTimes",
        row_to_json(review.*) AS "fsrsReview", (EXTRACT(EPOCH FROM review."reviewedAt") * 1000)::float8 AS "fsrsReviewTime",
        row_to_json(config.*) AS "fsrsConfig", row_to_json(state.*) AS "fsrsState",
        (EXTRACT(EPOCH FROM state."dueAt") * 1000)::float8 AS "fsrsDue", (EXTRACT(EPOCH FROM state."lastReviewAt") * 1000)::float8 AS "fsrsLast",
        EXISTS(SELECT 1 FROM ${table('FsrsState')} AS other WHERE other."lexicalSenseId" = assignment."lexicalSenseId") AS "otherState"
        FROM (SELECT 1) AS singleton
        LEFT JOIN ${table('ClozeAttempt')} AS prior ON prior."eventId" = ${eventId}
        LEFT JOIN ${table('StudyAttempt')} AS prior_study ON prior_study."eventId" = prior."eventId"
        LEFT JOIN ${table('ClozeAssignment')} AS assignment ON assignment.id = ${id}
        LEFT JOIN ${table('ExerciseGenerationJob')} AS job ON job."assignmentId" = assignment.id
        LEFT JOIN ${table('ClozeExercise')} AS exercise ON exercise.id = COALESCE(prior."exerciseId", assignment."exerciseId")
        LEFT JOIN ${table('FsrsReview')} AS review ON review."reviewEventId" = ${`cloze:${eventId}`}
        LEFT JOIN ${table('FsrsState')} AS state ON state."learnerId" = 'local' AND state."lexicalSenseId" = assignment."lexicalSenseId"
        LEFT JOIN LATERAL (SELECT * FROM ${table('FsrsConfigRevision')} ORDER BY revision DESC LIMIT 1) AS config ON TRUE`);
      if (context.priorId) {
        if (context.priorAssignmentId !== id || context.priorResponse !== JSON.stringify(values) || (grade !== undefined && context.priorRating !== grade) || (context.priorMistakes !== null && context.priorMistakes !== mistakeCount)) throw new ConflictException('Identyfikator odpowiedzi został użyty z innymi danymi.');
        if (context.contentJson === null) throw new ConflictException('Nie znaleziono ćwiczenia.');
        const exercise = parseJson<Exercise>(context.contentJson, {} as Exercise);
        return { accepted: { correct: context.priorCorrect!, rating: context.priorRating!, kind: context.priorKind ?? 'due', sentence: this.evaluator.evaluate(exercise, values).sentence, exercise: publicExercise(exercise) }, generation: { processed: context.jobProcessed ?? 0, total: context.jobTotal ?? 1 } };
      }
      if (!context.assignmentId || context.assignmentStatus !== 'ready' || !context.exerciseId || !context.lexicalSenseId || !context.createdAt || !context.assignmentKind) throw new ConflictException('Ćwiczenie nie jest gotowe lub zostało już ocenione.');
      if (!context.exerciseVerified) throw new ConflictException('Ćwiczenie oczekuje na aktualną weryfikację.');
      if (context.contentJson === null || context.position === null) throw new ConflictException('Nie znaleziono ćwiczenia.');
      const assignment = { lexicalSenseId: context.lexicalSenseId, exerciseId: context.exerciseId, kind: context.assignmentKind, reviewSnapshotJson: context.snapshot || '[]', createdAt: context.createdAt };
      const row = { id: context.exerciseId, position: context.position, contentJson: context.contentJson };
      const exercise = parseJson<Exercise>(row.contentJson, {} as Exercise);
      if (!this.validator.valid(exercise, assignment.lexicalSenseId, row.position) || Object.keys(values).length !== exercise.gaps.length || exercise.gaps.some((gap) => !(gap in values))) throw new BadRequestException('Odpowiedź nie pasuje do luk ćwiczenia.');
      const snapshot = parseJson<unknown>(assignment.reviewSnapshotJson, []);
      const hasNewReview = Array.isArray(snapshot) && snapshot.every((item) => typeof item === 'string')
        ? context.reviews.some((review) => !snapshot.includes(review)) : context.recentReview;
      if (hasNewReview) throw new ConflictException('To znaczenie zostało już ocenione.');
      if (!context.meaningExists) throw new NotFoundException('Nie znaleziono LexicalSense.');
      const correct = this.evaluator.evaluate(exercise, values).correct;
      const rating = grade === undefined ? (correct ? Rating.Easy : Rating.Again) : grade as 1 | 2 | 3 | 4;
      const reviewedAt = submittedAt, reviewId = `cloze:${eventId}`;
      const fsrsSnapshot: ReviewSnapshot = {
        review: context.fsrsReview && { ...context.fsrsReview, reviewedAt: new Date(context.fsrsReviewTime!) },
        config: context.fsrsConfig,
        state: context.fsrsState && { ...context.fsrsState, dueAt: new Date(context.fsrsDue!), lastReviewAt: context.fsrsLast === null ? null : new Date(context.fsrsLast) },
        otherState: context.otherState,
      };
      const prepared = await this.scheduler.prepareReview({ reviewEventId: reviewId, lexicalSenseId: assignment.lexicalSenseId, rating, reviewedAt }, fsrsSnapshot);
      const observation = exercise.primary_grammar_target !== null && !context.earlierTimes.some((time) => dayKey(new Date(time)) === dayKey(reviewedAt)) && mistakeCount !== undefined
        ? this.grammar.prepare({ eventId, taxonomyNodeId: exercise.primary_grammar_target.taxonomy_node_id, correct, mistakeCount: mistakeCount as number, observedAt: reviewedAt }) : null;
      const stateWrite = prepared.alreadyApplied ? Prisma.sql`SELECT 1 AS id FROM changed` : prepared.expectedVersion === null
        ? Prisma.sql`INSERT INTO ${table('FsrsState')} (id, "learnerId", "lexicalSenseId", "dueAt", stability, difficulty, state, reps, lapses, "lastReviewAt", "schedulerData", "configRevision", version, "updatedAt")
            SELECT ${prepared.stateId}, 'local', ${assignment.lexicalSenseId}, ${prepared.dueAt}, ${prepared.stability}, ${prepared.difficulty}, ${prepared.state}, ${prepared.reps}, ${prepared.lapses}, ${prepared.lastReviewAt}, ${prepared.schedulerData}, ${prepared.configRevision}, 0, ${reviewedAt} FROM changed RETURNING 1 AS id`
        : Prisma.sql`UPDATE ${table('FsrsState')} SET "dueAt" = ${prepared.dueAt}, stability = ${prepared.stability}, difficulty = ${prepared.difficulty}, state = ${prepared.state}, reps = ${prepared.reps}, lapses = ${prepared.lapses}, "lastReviewAt" = ${prepared.lastReviewAt}, "schedulerData" = ${prepared.schedulerData}, "configRevision" = ${prepared.configRevision}, version = version + 1, "updatedAt" = ${reviewedAt}
            WHERE id = ${prepared.stateId} AND version = ${prepared.expectedVersion} AND EXISTS (SELECT 1 FROM changed) RETURNING 1 AS id`;
      const reviewWrite = prepared.alreadyApplied ? Prisma.sql`SELECT 1 AS id FROM state_write`
        : Prisma.sql`INSERT INTO ${table('FsrsReview')} ("reviewEventId", "lexicalSenseId", rating, "reviewedAt", "revlogJson", "cardJson", "configRevision")
            SELECT ${reviewId}, ${assignment.lexicalSenseId}, ${rating}, ${reviewedAt}, ${prepared.revlogJson}, ${prepared.schedulerData}, ${prepared.configRevision} FROM state_write RETURNING 1 AS id`;
      const configWrite = prepared.initializeConfig ? Prisma.sql`INSERT INTO ${table('FsrsConfigRevision')} (revision, "modelVersion", "overridesJson") VALUES (${prepared.configRevision}, ${prepared.configModelVersion}, ${prepared.configOverridesJson}) ON CONFLICT (revision) DO NOTHING RETURNING revision`
        : Prisma.sql`SELECT 1 AS revision`;
      const grammarWrite = observation ? Prisma.sql`INSERT INTO ${table('GrammarObservation')} ("eventId", "taxonomyNodeId", outcome, weight, "mistakeCount", "observedAt")
          SELECT ${observation.eventId}, ${observation.taxonomyNodeId}, ${observation.outcome}, ${observation.weight}, ${observation.mistakeCount}, ${observation.observedAt} FROM attempt RETURNING "eventId"`
        : Prisma.sql`SELECT NULL::text AS "eventId" WHERE false`;
      const [changed] = await tx.$queryRaw<Array<{ count: number }>>(Prisma.sql`
        WITH changed AS (
          UPDATE ${table('ClozeAssignment')} SET status = 'answered', "updatedAt" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
          WHERE id = ${id} AND status = 'ready' RETURNING id
        ), config_write AS (${configWrite}
        ), state_write AS (${stateWrite}
        ), review_write AS (${reviewWrite}
        ), study AS (
          INSERT INTO ${table('StudyAttempt')} ("eventId", "lexicalSenseId", "presentationToken", kind, rating, "reviewedAt", "dayKey", "fsrsReviewEventId")
          SELECT ${eventId}, ${assignment.lexicalSenseId}, ${`cloze:${id}`}, ${assignment.kind}, ${rating}, ${reviewedAt}, ${dayKey(reviewedAt)}, ${reviewId}
          FROM review_write RETURNING "eventId"
        ), attempt AS (
          INSERT INTO ${table('ClozeAttempt')} ("eventId", "assignmentId", "lexicalSenseId", "exerciseId", "responseJson", correct, rating, "mistakeCount", "reviewedAt")
          SELECT ${eventId}, ${id}, ${assignment.lexicalSenseId}, ${row.id}, ${JSON.stringify(values)}, ${correct}, ${rating}, ${mistakeCount as number | undefined ?? null}, ${reviewedAt}
          FROM study RETURNING "eventId"
        ), usage AS (
          INSERT INTO ${table('ClozeExerciseUsage')} ("exerciseId", "usedAt") SELECT ${row.id}, ${reviewedAt} FROM attempt
          ON CONFLICT ("exerciseId") DO NOTHING RETURNING "exerciseId"
        ), grammar AS (${grammarWrite}
        ) SELECT count(*)::int AS count FROM review_write`);
      if (!changed.count) throw new ConflictException('Ćwiczenie zostało już ocenione.');
      return { accepted: { correct, rating, kind: assignment.kind, sentence: this.evaluator.evaluate(exercise, values).sentence, exercise: publicExercise(exercise) }, generation: { processed: context.jobProcessed ?? 0, total: context.jobTotal ?? 1 } };
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        break;
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && (['P2002', 'P2034'].includes(error.code) || (error.code === 'P2010' && ['23505', '40001', '40P01'].includes(String(error.meta?.code))))) {
          if (retry < 2) continue;
          throw new ConflictException('Stan ćwiczenia zmienił się podczas zapisu.');
        }
        throw error;
      }
    }
    if (!completed) throw new ConflictException('Nie udało się zapisać odpowiedzi.');
    const [view, next] = await Promise.all([
      advance ? Promise.resolve({ id, status: 'ready', generation: completed.generation, failures: {}, failureLabels: {}, finished: true, current: null }) : this.get(id),
      advance ? this.createNext(advanceMode === 'review' ? 'review' : 'all', `next-${eventId}`) : Promise.resolve(undefined),
    ]);
    return { accepted: completed.accepted, ...view, ...(advance ? { next: next ?? null } : {}) };
  }
}
