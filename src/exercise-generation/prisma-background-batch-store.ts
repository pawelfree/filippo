import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { EXERCISE_VALIDATOR, type ExerciseValidatorPort } from '../exercise-catalog/exercise-validator.port';
import { parseJson } from '../shared/json';
import { exerciseValidationRevision } from '../exercise-catalog/validation-revision';
import type { GenerationResult } from './exercise.types';
import type { BackgroundBatchStore } from './background-batch-store.port';

@Injectable()
export class PrismaBackgroundBatchStore implements BackgroundBatchStore {
  constructor(@Inject(PrismaService) private readonly db: PrismaService,
    @Inject(EXERCISE_VALIDATOR) private readonly validator: ExerciseValidatorPort) {}
  unfinished() { return this.db.backgroundExerciseBatch.findMany({ where: { status: { in: ['running', 'waiting'] } }, orderBy: { createdAt: 'asc' } }); }
  async pendingSenseIds() {
    const jobs = await this.db.exerciseGenerationJob.findMany({ where: { status: { in: ['queued', 'running'] } }, select: { lexicalSenseIdsJson: true } });
    return jobs.flatMap((job) => parseJson<string[]>(job.lexicalSenseIdsJson, []));
  }
  async missingSenseIds(excluded: string[], limit: number) {
    const rows = await this.db.lexicalSense.findMany({ where: {
      id: { notIn: excluded },
      clozeExercises: { none: { usage: { is: null }, OR: [{ validationRevision: { not: -exerciseValidationRevision } }, { validationRevision: null }] } },
    }, select: { id: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: limit });
    return rows.map((row) => row.id);
  }
  create(ids: string[]) { return this.db.backgroundExerciseBatch.create({ data: { lexicalSenseIdsJson: JSON.stringify(ids), total: ids.length } }); }
  async rememberResponse(id: string, responseId: string) { await this.db.backgroundExerciseBatch.update({ where: { id }, data: { responseId } }); }
  async responseId(id: string) { return (await this.db.backgroundExerciseBatch.findUnique({ where: { id }, select: { responseId: true } }))?.responseId ?? null; }
  async fail(id: string, ids: string[], message: string, resumable: boolean) {
    await this.db.backgroundExerciseBatch.updateMany({ where: { id, status: { in: ['running', 'waiting'] } }, data: { status: resumable ? 'waiting' : 'failed', failuresJson: JSON.stringify(Object.fromEntries(ids.map((senseId) => [senseId, message]))) } });
  }
  async save(id: string, ids: string[], result: GenerationResult) {
    const failures: Record<string, string> = {};
    await this.db.$transaction(async (tx) => {
      const active = await tx.backgroundExerciseBatch.findFirst({ where: { id, status: { in: ['running', 'waiting'] } } });
      if (!active) return;
      const returned = new Map(result.results.map((entry) => [entry.lexical_sense_id, entry]));
      for (const senseId of ids) {
        const sense = await tx.lexicalSense.findUnique({ where: { id: senseId }, select: { id: true } });
        if (!sense || await tx.clozeExercise.count({ where: { lexicalSenseId: senseId, usage: { is: null }, OR: [{ validationRevision: { not: -exerciseValidationRevision } }, { validationRevision: null }] } })) continue;
        const previous = await tx.clozeExercise.aggregate({ where: { lexicalSenseId: senseId }, _max: { batch: true } });
        const batchNumber = (previous._max.batch ?? 0) + 1;
        const slots = returned.get(senseId)?.slots || [];
        let saved = 0;
        let firstExerciseId: string | null = null;
        for (const slot of slots) {
          if (slot.exercise && this.validator.valid(slot.exercise, senseId, slot.position)) {
            const exercise = await tx.clozeExercise.create({ data: { lexicalSenseId: senseId, batch: batchNumber, position: slot.position, contentJson: JSON.stringify(slot.exercise) } });
            firstExerciseId ??= exercise.id;
            saved++;
          } else failures[`${senseId}:${slot.position}`] = slot.failure?.reason || 'Nie udało się wygenerować poprawnego ćwiczenia.';
        }
        if (firstExerciseId) await tx.clozeAssignment.updateMany({ where: { lexicalSenseId: senseId, status: { in: ['preparing', 'failed'] }, exerciseId: null }, data: { status: 'ready', exerciseId: firstExerciseId } });
        if (!saved) failures[senseId] ??= 'Nie udało się wygenerować ćwiczenia.';
      }
      await tx.backgroundExerciseBatch.update({ where: { id }, data: { status: Object.keys(failures).length ? 'partial' : 'ready', failuresJson: JSON.stringify(failures), processed: ids.length } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return Object.keys(failures).length > 0;
  }
}
