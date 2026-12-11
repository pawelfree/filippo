import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { EXERCISE_VALIDATOR, type ExerciseValidatorPort } from '../exercise-catalog/exercise-validator.port';
import type { Exercise } from '../exercise-generation/exercise.types';
import { parseJson } from '../shared/json';
import type { StudyAvailabilityPort } from './study-availability.port';
import type { ClozeCandidate } from './study-selection.port';
import type { FsrsState } from '@prisma/client';

// Increment when exercise validation rules or the taxonomy change.
const exerciseValidationRevision = 1;

@Injectable()
export class PrismaStudyAvailability implements StudyAvailabilityPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService, @Inject(EXERCISE_VALIDATOR) private readonly validator: ExerciseValidatorPort) {}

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

  async readySenses(): Promise<Set<string>> {
    await this.validatePendingExercises();
    const records = await this.prisma.clozeExercise.findMany({ where: { validationRevision: exerciseValidationRevision }, select: { lexicalSenseId: true }, distinct: ['lexicalSenseId'] });
    return new Set(records.map((row) => row.lexicalSenseId));
  }

  async nextClozeCandidate(now: Date, mode: 'all' | 'review' | 'new', assignmentId?: string) {
    const schema = new URL(process.env.DATABASE_URL!).searchParams.get('schema') || 'public';
    const table = (name: string) => Prisma.raw(`"${schema.replace(/"/g, '""')}"."${name}"`);
    type Due = { card: FsrsState; dueMs: number; lastMs: number | null };
    type Candidate = Omit<ClozeCandidate, 'last'> & { last: { exerciseId: string; reviewedMs: number } | null };
    type Result = { existing: boolean; candidate: Candidate | null; incomplete: boolean; configModel: string | null; dueToValidate: Due[]; pending: boolean };
    const read = async () => (await this.prisma.$queryRaw<Result[]>(Prisma.sql`
      WITH due AS MATERIALIZED (
        SELECT state.*, EXISTS(SELECT 1 FROM ${table('ClozeExercise')} AS exercise WHERE exercise."lexicalSenseId" = state."lexicalSenseId" AND exercise."validationRevision" = ${exerciseValidationRevision}) AS ready
        FROM ${table('FsrsState')} AS state WHERE state."learnerId" = 'local' AND state."dueAt" <= ${now}
      ), due_choice AS (
        SELECT "lexicalSenseId", "dueAt" FROM due WHERE ready AND ${mode} <> 'new' ORDER BY "dueAt", "lexicalSenseId" LIMIT 1
      ), new_choice AS (
        SELECT sense.id FROM ${table('LexicalSense')} AS sense
        WHERE ${mode} <> 'review' AND NOT EXISTS (SELECT 1 FROM ${table('FsrsState')} AS state WHERE state."lexicalSenseId" = sense.id)
          AND EXISTS (SELECT 1 FROM ${table('ClozeExercise')} AS exercise WHERE exercise."lexicalSenseId" = sense.id AND exercise."validationRevision" = ${exerciseValidationRevision})
        ORDER BY sense."createdAt", sense.id LIMIT 1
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
          'lexicalSenseId', choice.id, 'kind', choice.kind, 'detailsJson', sense."detailsJson",
          'exercises', COALESCE((SELECT json_agg(json_build_object('id', exercise.id, 'lexicalSenseId', exercise."lexicalSenseId", 'batch', exercise.batch, 'position', exercise.position, 'contentJson', exercise."contentJson") ORDER BY exercise.batch, exercise.position) FROM ${table('ClozeExercise')} AS exercise WHERE exercise."lexicalSenseId" = choice.id), '[]'::json),
          'used', ARRAY(SELECT usage."exerciseId" FROM ${table('ClozeExerciseUsage')} AS usage JOIN ${table('ClozeExercise')} AS exercise ON exercise.id = usage."exerciseId" WHERE exercise."lexicalSenseId" = choice.id),
          'last', (SELECT json_build_object('exerciseId', attempt."exerciseId", 'reviewedMs', (EXTRACT(EPOCH FROM attempt."reviewedAt") * 1000)::float8) FROM ${table('ClozeAttempt')} AS attempt WHERE attempt."lexicalSenseId" = choice.id AND attempt."reviewedAt" <= ${now} ORDER BY attempt."reviewedAt" DESC, attempt."eventId" DESC LIMIT 1),
          'reviewSnapshot', ARRAY(SELECT review."reviewEventId" FROM ${table('FsrsReview')} AS review WHERE review."lexicalSenseId" = choice.id)
        ) FROM choice JOIN ${table('LexicalSense')} AS sense ON sense.id = choice.id) AS candidate
    `))[0];
    let result = await read();
    if (result.pending && !result.existing) { await this.validatePendingExercises(); result = await read(); }
    const candidate: ClozeCandidate | null = result.candidate && {
      ...result.candidate,
      last: result.candidate.last && { exerciseId: result.candidate.last.exerciseId, reviewedAt: new Date(result.candidate.last.reviewedMs) },
    };
    const dueToValidate = result.dueToValidate.map(({ card, dueMs, lastMs }) => ({ ...card, dueAt: new Date(dueMs), lastReviewAt: lastMs === null ? null : new Date(lastMs) }));
    return { existing: result.existing, candidate, incomplete: result.incomplete, configModel: result.configModel, dueToValidate };
  }

  async overview(now: Date) {
    const schema = new URL(process.env.DATABASE_URL!).searchParams.get('schema') || 'public';
    const table = (name: string) => Prisma.raw(`"${schema.replace(/"/g, '""')}"."${name}"`);
    const read = async () => (await this.prisma.$queryRaw<Array<{ dueCount: number; newCount: number; nextDueAt: Date | null; pending: boolean }>>(Prisma.sql`
      SELECT
        (SELECT count(*)::int FROM ${table('FsrsState')} AS state
          WHERE state."learnerId" = 'local' AND state."dueAt" <= ${now}
            AND EXISTS (SELECT 1 FROM ${table('ClozeExercise')} AS exercise WHERE exercise."lexicalSenseId" = state."lexicalSenseId" AND exercise."validationRevision" = ${exerciseValidationRevision})) AS "dueCount",
        (SELECT count(*)::int FROM ${table('LexicalSense')} AS sense
          WHERE NOT EXISTS (SELECT 1 FROM ${table('FsrsState')} AS state WHERE state."lexicalSenseId" = sense.id)
            AND EXISTS (SELECT 1 FROM ${table('ClozeExercise')} AS exercise WHERE exercise."lexicalSenseId" = sense.id AND exercise."validationRevision" = ${exerciseValidationRevision})) AS "newCount",
        (SELECT min(state."dueAt") FROM ${table('FsrsState')} AS state WHERE state."learnerId" = 'local' AND state."dueAt" > ${now}) AS "nextDueAt",
        EXISTS (SELECT 1 FROM ${table('ClozeExercise')} AS exercise WHERE exercise."validationRevision" IS NULL OR exercise."validationRevision" NOT IN (${exerciseValidationRevision}, ${-exerciseValidationRevision})) AS pending
    `))[0];
    let result = await read();
    if (result.pending) { await this.validatePendingExercises(); result = await read(); }
    return { dueCount: result.dueCount, newCount: result.newCount, nextDueAt: result.nextDueAt };
  }
}
