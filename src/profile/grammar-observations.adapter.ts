import { Injectable } from '@nestjs/common';
import { prismaTransaction } from '../transactions/prisma-unit-of-work';
import type { UnitOfWork } from '../transactions/unit-of-work';
import { recordGrammarObservation } from './grammar-observations';
import type { GrammarObservationsPort } from './grammar-profile.port';

@Injectable()
export class GrammarObservationsAdapter implements GrammarObservationsPort {
  async mistakeCount(unit: UnitOfWork, eventId: string): Promise<number | null> {
    const tx = prismaTransaction(unit);
    const rows = await tx.$queryRaw<Array<{ mistakeCount: number }>>`SELECT "mistakeCount" FROM "GrammarObservation" WHERE "eventId" = ${eventId}`;
    return rows.length ? rows[0].mistakeCount : null;
  }
  record(unit: UnitOfWork, input: { eventId: string; taxonomyNodeId: string; correct: boolean; mistakeCount: number; observedAt: Date }): Promise<void> {
    return recordGrammarObservation(prismaTransaction(unit), input);
  }
}
