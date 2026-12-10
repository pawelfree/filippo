import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { prismaTransaction } from '../transactions/prisma-unit-of-work';
import type { UnitOfWork } from '../transactions/unit-of-work';
import type { Exercise } from '../exercise-generation/exercise.types';
import type { ExerciseCatalogPort } from './exercise-catalog.port';

@Injectable()
export class PrismaExerciseCatalog implements ExerciseCatalogPort {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  all(unit?: UnitOfWork) { return (unit ? prismaTransaction(unit) : this.db).clozeExercise.findMany(); }
  findBySenses(ids: string[], unit?: UnitOfWork) {
    return (unit ? prismaTransaction(unit) : this.db).clozeExercise.findMany({ where: { lexicalSenseId: { in: ids } }, orderBy: [{ batch: 'asc' }, { position: 'asc' }] });
  }
  async usedForSenses(ids: string[]) {
    const rows = await this.db.clozeExerciseUsage.findMany({ where: { exercise: { lexicalSenseId: { in: ids } } }, select: { exerciseId: true } });
    return rows.map((row) => row.exerciseId);
  }
  findById(unit: UnitOfWork, id: string) { return prismaTransaction(unit).clozeExercise.findUnique({ where: { id } }); }
  save(unit: UnitOfWork, lexicalSenseId: string, batch: number, position: number, exercise: Exercise) {
    return prismaTransaction(unit).clozeExercise.create({ data: { lexicalSenseId, batch, position, contentJson: JSON.stringify(exercise) } });
  }
  async markUsed(unit: UnitOfWork, id: string, usedAt: Date) {
    await prismaTransaction(unit).clozeExerciseUsage.upsert({ where: { exerciseId: id }, create: { exerciseId: id, usedAt }, update: {} });
  }
  async resetUsage(unit?: UnitOfWork) { return (await (unit ? prismaTransaction(unit) : this.db).clozeExerciseUsage.deleteMany()).count; }
}
