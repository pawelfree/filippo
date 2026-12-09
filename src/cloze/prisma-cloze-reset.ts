import { Injectable } from '@nestjs/common';
import type { UnitOfWork } from '../transactions/unit-of-work';
import { prismaTransaction } from '../transactions/prisma-unit-of-work';
import type { ClozeResetPort } from './cloze-reset.port';
@Injectable()
export class PrismaClozeReset implements ClozeResetPort {
  async clear(unit: UnitOfWork) {
    const db = prismaTransaction(unit);
    await db.exerciseGenerationJob.updateMany({ where: { assignmentId: { not: null }, status: { in: ['queued', 'running'] } }, data: { status: 'failed', failuresJson: JSON.stringify({ generation: 'Przygotowanie przerwano podczas czyszczenia postępu.' }) } });
    await db.clozeAttempt.deleteMany();
    await db.clozeAssignment.deleteMany();
  }
}
