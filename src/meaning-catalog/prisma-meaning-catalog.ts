import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { MeaningCatalogPort } from './meaning-catalog.port';

@Injectable()
export class PrismaMeaningCatalog implements MeaningCatalogPort {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}
  count(): Promise<number> { return this.prisma.lexicalSense.count(); }
}
