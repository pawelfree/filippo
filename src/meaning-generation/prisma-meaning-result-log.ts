import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { BatchResult } from '../meaning-catalog/meaning.types';
import type { MeaningResultLogPort } from './meaning-result-log.port';
@Injectable()
export class PrismaMeaningResultLog implements MeaningResultLogPort {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}
  async record(result: BatchResult): Promise<string | undefined> {
    try { return (await this.db.openAiGenerationResult.create({ data: { resultJson: JSON.stringify(result), outcome: 'received' } })).id; }
    catch { return undefined; }
  }
  async mark(id: string | undefined, outcome: string, validation?: unknown): Promise<void> {
    if (!id) return;
    try { await this.db.openAiGenerationResult.update({ where: { id }, data: { outcome, validationJson: validation === undefined ? null : JSON.stringify(validation) } }); }
    catch { /* Logging failures do not change the generation verdict. */ }
  }
}
