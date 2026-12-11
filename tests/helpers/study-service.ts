import { StudyService } from '../../src/study/study.service';
import { FsrsReviewScheduler } from '../../src/review-scheduler/fsrs-review-scheduler';
import { PrismaMeaningCatalog } from '../../src/meaning-catalog/prisma-meaning-catalog';
import { PrismaExerciseCatalog } from '../../src/exercise-catalog/prisma-exercise-catalog';
import { PrismaClozeReset } from '../../src/cloze/prisma-cloze-reset';
import type { PrismaService } from '../../src/database/prisma.service';
import type { FsrsService } from '../../src/fsrs/fsrs.service';
import { ExerciseContentValidator } from '../../src/exercise-catalog/exercise-content';
import { PrismaStudyAvailability } from '../../src/study/prisma-study-availability';
export function makeStudyService(prisma: PrismaService, fsrs: FsrsService): StudyService {
  return new StudyService(prisma, new FsrsReviewScheduler(prisma, fsrs), new PrismaMeaningCatalog(prisma), new PrismaClozeReset(), new PrismaExerciseCatalog(prisma), new PrismaStudyAvailability(prisma, new ExerciseContentValidator()));
}
