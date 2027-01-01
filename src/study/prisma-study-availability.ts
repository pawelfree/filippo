import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { EXERCISE_VALIDATOR, type ExerciseValidatorPort } from '../exercise-catalog/exercise-validator.port';
import type { Exercise } from '../exercise-generation/exercise.types';
import { parseJson } from '../shared/json';
import type { StudyAvailabilityPort } from './study-availability.port';
import type { ClozeCandidate } from './study-selection.port';
import type { FsrsState } from '@prisma/client';
import { dayKey } from '../shared/study-day';
import { exerciseValidationRevision } from '../exercise-catalog/validation-revision';
import { verifiedExercise } from '../exercise-catalog/verification-eligibility';
import { DailyStudyPlan } from './daily-study-plan';


@Injectable()
export class PrismaStudyAvailability implements StudyAvailabilityPort {
  private readonly daily: DailyStudyPlan;
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService, @Inject(EXERCISE_VALIDATOR) private readonly validator: ExerciseValidatorPort) {
    this.daily = new DailyStudyPlan(prisma, () => this.readySenses());
  }

  dailySettings() { return this.daily.setting(); }
  claimDailyGoal(eventId: unknown) { return this.daily.claimGoal(eventId); }
  setDailyLimit(value: unknown) { return this.daily.setLimit(value); }
  ensureDailyPlan(now = new Date()) { return this.daily.ensure(now); }

  private async validatePendingExercises(): Promise<void> {
    const records = await this.prisma.clozeExercise.findMany({
      where: { OR: [{ validationRevision: null }, { validationRevision: { notIn: [exerciseValidationRevision, -exerciseValidationRevision] } }] },
      select: { id: true, lexicalSenseId: true, position: true, contentJson: true },
    });
    if (!records.length) return;
    const schema = new URL(process.env.DATABASE_URL!).searchParams.get('schema') || 'public';
    const table = Prisma.raw(`"${schema.replace(/"/g, '""')}"."ClozeExercise"`);
    for (let offset = 0; offset < records.length; offset += 500) {
      const rows = records.slice(offset, offset + 500).map((row) => Prisma.sql`(${row.id}, ${row.lexicalSenseId}, ${row.position}, ${row.contentJson}, ${this.validator.valid(parseJson<Exercise>(row.contentJson, {} as Exercise), row.lexicalSenseId, row.position) ? exerciseValidationRevision : -exerciseValidationRevision})`);
      await this.prisma.$executeRaw(Prisma.sql`UPDATE ${table} AS exercise SET "validationRevision" = input.revision
        FROM (VALUES ${Prisma.join(rows)}) AS input(id, sense_id, position, content, revision)
        WHERE exercise.id = input.id AND exercise."lexicalSenseId" = input.sense_id
          AND exercise.position = input.position AND exercise."contentJson" = input.content`);
    }
  }

  private successfulDays(exerciseId: Prisma.Sql, usedAt: Prisma.Sql, now: Date, table: (name: string) => Prisma.Sql) {
    return Prisma.sql`(SELECT count(DISTINCT (a."reviewedAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Warsaw')::date)::int
      FROM ${table('ClozeAttempt')} a
      WHERE a."exerciseId" = ${exerciseId} AND a."reviewedAt" >= ${usedAt} AND a."reviewedAt" <= ${now}
        AND a.rating IN (2, 3, 4)
        AND NOT EXISTS (SELECT 1 FROM ${table('ClozeAttempt')} reset_attempt
          WHERE reset_attempt."exerciseId" = a."exerciseId" AND reset_attempt."reviewedAt" >= ${usedAt}
            AND reset_attempt."reviewedAt" <= ${now} AND reset_attempt.rating = 1
            AND (reset_attempt."reviewedAt", reset_attempt."eventId") > (a."reviewedAt", a."eventId")))`;
  }

  private availableExercise(senseId: Prisma.Sql, now: Date, table: (name: string) => Prisma.Sql) {
    return Prisma.sql`(EXISTS (SELECT 1 FROM ${table('ClozeExercise')} e
      WHERE e."lexicalSenseId" = ${senseId} AND e."validationRevision" = ${exerciseValidationRevision} AND ${verifiedExercise(table)}
        AND NOT EXISTS (SELECT 1 FROM ${table('ClozeExerciseUsage')} u WHERE u."exerciseId" = e.id))
      OR EXISTS (SELECT 1 FROM (SELECT a."exerciseId", a."reviewedAt", u."usedAt" FROM ${table('ClozeAttempt')} a
        JOIN ${table('ClozeExerciseUsage')} u ON u."exerciseId" = a."exerciseId" AND a."reviewedAt" >= u."usedAt"
        WHERE a."lexicalSenseId" = ${senseId} AND a."reviewedAt" <= ${now}
        ORDER BY a."reviewedAt" DESC, a."eventId" DESC LIMIT 1) last_attempt
        JOIN ${table('ClozeExercise')} e ON e.id = last_attempt."exerciseId" AND e."validationRevision" = ${exerciseValidationRevision} AND ${verifiedExercise(table)}
        WHERE (last_attempt."reviewedAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Warsaw')::date = ${dayKey(now)}::date
          OR ${this.successfulDays(Prisma.sql`last_attempt."exerciseId"`, Prisma.sql`last_attempt."usedAt"`, now, table)} < 3))`;
  }

  async readySenses(): Promise<Set<string>> {
    await this.validatePendingExercises();
    const schema = new URL(process.env.DATABASE_URL!).searchParams.get('schema') || 'public';
    const table = (name: string) => Prisma.raw(`"${schema.replace(/"/g, '""')}"."${name}"`);
    const records = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT sense.id FROM ${table('LexicalSense')} sense WHERE ${this.availableExercise(Prisma.sql`sense.id`, new Date(), table)}
    `);
    return new Set(records.map((row) => row.id));
  }

  async nextClozeCandidate(now: Date, mode: 'all' | 'review' | 'new', assignmentId?: string) {
    const plan = mode === 'review' ? { remainingIds: [] as string[] } : await this.daily.summary(now);
    const schema = new URL(process.env.DATABASE_URL!).searchParams.get('schema') || 'public';
    const table = (name: string) => Prisma.raw(`"${schema.replace(/"/g, '""')}"."${name}"`);
    type Due = { card: FsrsState; dueMs: number; lastMs: number | null };
    type Candidate = Omit<ClozeCandidate, 'last'> & { last: { exerciseId: string; reviewedMs: number; successfulDays: number } | null };
    type Result = { existing: boolean; candidate: Candidate | null; incomplete: boolean; configModel: string | null; dueToValidate: Due[]; pending: boolean };
    const available = (senseId: Prisma.Sql) => this.availableExercise(senseId, now, table);
    const read = async () => (await this.prisma.$queryRaw<Result[]>(Prisma.sql`
      WITH due AS MATERIALIZED (
        SELECT state.*, ${available(Prisma.sql`state."lexicalSenseId"`)} AS ready
        FROM ${table('FsrsState')} AS state WHERE state."learnerId" = 'local' AND state."dueAt" <= ${now}
      ), due_choice AS (
        SELECT "lexicalSenseId", "dueAt" FROM due WHERE ready AND ${mode} <> 'new' ORDER BY "dueAt", "lexicalSenseId" LIMIT 1
      ), new_choice AS (
        SELECT sense.id FROM ${table('LexicalSense')} AS sense
        WHERE ${mode} <> 'review' AND NOT EXISTS (SELECT 1 FROM ${table('FsrsState')} AS state WHERE state."lexicalSenseId" = sense.id)
          AND ${available(Prisma.sql`sense.id`)}
        ORDER BY array_position(ARRAY[${plan.remainingIds.length ? Prisma.join(plan.remainingIds) : Prisma.sql`NULL::text`}]::text[], sense.id) NULLS LAST, sense."createdAt", sense.id LIMIT 1
      ), choice AS (
        SELECT "lexicalSenseId" AS id, 'due'::text AS kind, 0 AS priority FROM due_choice
        UNION ALL SELECT id, 'new'::text AS kind, 1 AS priority FROM new_choice
        ORDER BY priority LIMIT 1
      ) SELECT
        EXISTS(SELECT 1 FROM ${table('ClozeAssignment')} AS assignment WHERE assignment.id = ${assignmentId ?? null}) AS existing,
        EXISTS(SELECT 1 FROM ${table('ClozeExercise')} AS exercise WHERE exercise."validationRevision" IS NULL OR exercise."validationRevision" NOT IN (${exerciseValidationRevision}, ${-exerciseValidationRevision})) AS pending,
        EXISTS(SELECT 1 FROM ${table('FsrsState')} AS state WHERE state."learnerId" <> 'local' OR state."schedulerData" IS NULL OR state."configRevision" IS NULL) AS incomplete,
        (SELECT config."modelVersion" FROM ${table('FsrsConfigRevision')} AS config ORDER BY config.revision DESC LIMIT 1) AS "configModel",
        COALESCE((SELECT json_agg(json_build_object('card', row_to_json(due.*), 'dueMs', (EXTRACT(EPOCH FROM due."dueAt") * 1000)::float8, 'lastMs', (EXTRACT(EPOCH FROM due."lastReviewAt") * 1000)::float8) ORDER BY due."dueAt", due."lexicalSenseId")
          FROM due WHERE ${mode} <> 'new' AND (NOT EXISTS(SELECT 1 FROM due_choice) OR (due."dueAt", due."lexicalSenseId") <= (SELECT "dueAt", "lexicalSenseId" FROM due_choice))), '[]'::json) AS "dueToValidate",
        (SELECT json_build_object(
          'lexicalSenseId', choice.id, 'lexicalItem', sense."lexicalItem", 'kind', choice.kind, 'detailsJson', sense."detailsJson",
          'exercises', COALESCE((SELECT json_agg(json_build_object('id', e.id, 'lexicalSenseId', e."lexicalSenseId", 'batch', e.batch, 'position', e.position, 'contentJson', e."contentJson") ORDER BY e.batch, e.position) FROM ${table('ClozeExercise')} AS e WHERE e."lexicalSenseId" = choice.id AND ${verifiedExercise(table)}), '[]'::json),
          'used', ARRAY(SELECT usage."exerciseId" FROM ${table('ClozeExerciseUsage')} AS usage JOIN ${table('ClozeExercise')} AS exercise ON exercise.id = usage."exerciseId" WHERE exercise."lexicalSenseId" = choice.id),
          'last', (SELECT json_build_object('exerciseId', attempt."exerciseId", 'reviewedMs', (EXTRACT(EPOCH FROM attempt."reviewedAt") * 1000)::float8, 'successfulDays', ${this.successfulDays(Prisma.sql`attempt."exerciseId"`, Prisma.sql`usage."usedAt"`, now, table)}) FROM ${table('ClozeAttempt')} AS attempt JOIN ${table('ClozeExerciseUsage')} usage ON usage."exerciseId" = attempt."exerciseId" AND attempt."reviewedAt" >= usage."usedAt" WHERE attempt."lexicalSenseId" = choice.id AND attempt."reviewedAt" <= ${now} ORDER BY attempt."reviewedAt" DESC, attempt."eventId" DESC LIMIT 1),
          'reviewSnapshot', ARRAY(SELECT review."reviewEventId" FROM ${table('FsrsReview')} AS review WHERE review."lexicalSenseId" = choice.id)
        ) FROM choice JOIN ${table('LexicalSense')} AS sense ON sense.id = choice.id) AS candidate
    `))[0];
    let result = await read();
    if (result.pending && !result.existing) { await this.validatePendingExercises(); result = await read(); }
    const candidate: ClozeCandidate | null = result.candidate && {
      ...result.candidate,
      last: result.candidate.last && { exerciseId: result.candidate.last.exerciseId, reviewedAt: new Date(result.candidate.last.reviewedMs), successfulDays: result.candidate.last.successfulDays },
    };
    const dueToValidate = result.dueToValidate.map(({ card, dueMs, lastMs }) => ({ ...card, dueAt: new Date(dueMs), lastReviewAt: lastMs === null ? null : new Date(lastMs) }));
    return { existing: result.existing, candidate, incomplete: result.incomplete, configModel: result.configModel, dueToValidate };
  }

  async overview(now: Date) {
    const plan = await this.daily.summary(now);
    const schema = new URL(process.env.DATABASE_URL!).searchParams.get('schema') || 'public';
    const table = (name: string) => Prisma.raw(`"${schema.replace(/"/g, '""')}"."${name}"`);
    const available = (senseId: Prisma.Sql) => this.availableExercise(senseId, now, table);
    const read = async () => (await this.prisma.$queryRaw<Array<{ dueCount: number; newCount: number; totalNewCount: number; nextDueAt: Date | null; pending: boolean; blockedCount: number }>>(Prisma.sql`
      WITH new_senses AS MATERIALIZED (
        SELECT sense.id, ${available(Prisma.sql`sense.id`)} AS ready
        FROM ${table('LexicalSense')} AS sense
        WHERE NOT EXISTS (SELECT 1 FROM ${table('FsrsState')} AS state WHERE state."lexicalSenseId" = sense.id)
      )
      SELECT
        (SELECT count(*)::int FROM ${table('FsrsState')} AS state
          WHERE state."learnerId" = 'local' AND state."dueAt" <= ${now}
            AND ${available(Prisma.sql`state."lexicalSenseId"`)}) AS "dueCount",
        (SELECT count(*)::int FROM new_senses AS sense WHERE sense.ready) AS "newCount",
        (SELECT count(*)::int FROM new_senses AS sense WHERE sense.ready) AS "totalNewCount",
        (SELECT min(state."dueAt") FROM ${table('FsrsState')} AS state WHERE state."learnerId" = 'local' AND state."dueAt" > ${now}) AS "nextDueAt",
        ((SELECT count(*)::int FROM ${table('FsrsState')} state WHERE state."learnerId" = 'local' AND state."dueAt" <= ${now} AND NOT ${available(Prisma.sql`state."lexicalSenseId"`)})
         + (SELECT count(*)::int FROM new_senses AS sense WHERE NOT sense.ready)) AS "blockedCount",
        EXISTS (SELECT 1 FROM ${table('ClozeExercise')} AS exercise WHERE exercise."validationRevision" IS NULL OR exercise."validationRevision" NOT IN (${exerciseValidationRevision}, ${-exerciseValidationRevision})) AS pending
    `))[0];
    let result = await read();
    if (result.pending) { await this.validatePendingExercises(); result = await read(); }
    const { remainingIds: _remainingIds, ...daily } = plan;
    return { dueCount: result.dueCount, newCount: result.newCount, totalNewCount: result.totalNewCount, nextDueAt: result.nextDueAt, daily, ...(result.blockedCount ? { blockedCount: result.blockedCount } : {}) };
  }
}
