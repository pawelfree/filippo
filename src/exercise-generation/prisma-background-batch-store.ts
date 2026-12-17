import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { EXERCISE_VALIDATOR, type ExerciseValidatorPort } from '../exercise-catalog/exercise-validator.port';
import { exerciseValidationRevision } from '../exercise-catalog/validation-revision';
import type { GenerationResult } from './exercise.types';

@Injectable()
export class PrismaBackgroundBatchStore  {
  constructor(@Inject(PrismaService) private readonly db: PrismaService,
    @Inject(EXERCISE_VALIDATOR) private readonly validator: ExerciseValidatorPort) {}
  async save(id: string, ids: string[], result: GenerationResult, token: string) {
    const failures: Record<string, string> = {};
    await this.db.$transaction(async (tx) => {
      const active = await tx.backgroundExerciseBatch.updateMany({ where: { id, status: 'running', leaseToken: token, leaseUntil: { gt: new Date() } }, data: { leaseUntil: new Date(Date.now() + 120_000) } });
      if (!active.count) return;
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
      await tx.backgroundExerciseBatch.update({ where: { id }, data: { status: Object.keys(failures).length ? 'partial' : 'ready', failuresJson: JSON.stringify(failures), processed: ids.length, leaseToken: null, leaseUntil: null } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return Object.keys(failures).length > 0;
  }
}
