import { Injectable } from '@nestjs/common';
import { prismaTransaction } from '../transactions/prisma-unit-of-work';
import type { UnitOfWork } from '../transactions/unit-of-work';
import { prepareGrammarObservation, recordGrammarObservation } from './grammar-observations';
import type { GrammarObservationsPort } from './grammar-profile.port';

@Injectable()
export class GrammarObservationsAdapter implements GrammarObservationsPort {
  prepare(input: { eventId: string; taxonomyNodeId: string; correct: boolean; mistakeCount: number; observedAt: Date }) { return prepareGrammarObservation(input); }
  async mistakeCount(unit: UnitOfWork, eventId: string): Promise<number | null> {
    const tx = prismaTransaction(unit);
    const row = await tx.grammarObservation.findUnique({ where: { eventId }, select: { mistakeCount: true } });
    return row?.mistakeCount ?? null;
  }
  record(unit: UnitOfWork, input: { eventId: string; taxonomyNodeId: string; correct: boolean; mistakeCount: number; observedAt: Date }): Promise<void> {
    return recordGrammarObservation(prismaTransaction(unit), input);
  }
}
