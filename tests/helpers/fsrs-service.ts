import { FsrsService } from '../../src/fsrs/fsrs.service';
import { PrismaMeaningCatalog } from '../../src/meaning-catalog/prisma-meaning-catalog';
import type { PrismaService } from '../../src/database/prisma.service';
export function makeFsrsService(prisma: PrismaService): FsrsService { return new FsrsService(prisma, new PrismaMeaningCatalog(prisma)); }
