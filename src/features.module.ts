import { Module } from '@nestjs/common';
import { TaxonomyController } from './taxonomy/taxonomy.controller';
import { TaxonomyService } from './taxonomy/taxonomy.service';
import { ProfileController } from './profile/profile.controller';
import { ProfileService } from './profile/profile.service';
import { LexicalSensesController } from './lexical-senses/lexical-senses.controller';
import { LexicalSensesService } from './lexical-senses/lexical-senses.service';
import { ExerciseGenerationInputController } from './exercise-generation-input/exercise-generation-input.controller';
import { ExerciseGenerationInputService } from './exercise-generation-input/exercise-generation-input.service';
import { ExerciseGenerator } from './exercise-generation/openai-exercise-generator';
import { EXERCISE_GENERATOR } from './exercise-generation/exercise-generator.port';
import { PrismaService } from './database/prisma.service';
import { MEANING_CATALOG } from './meaning-catalog/meaning-catalog.port';
import { PrismaMeaningCatalog } from './meaning-catalog/prisma-meaning-catalog';
import { FsrsService } from './fsrs/fsrs.service';
import { StudyController } from './study/study.controller';
import { StudyService } from './study/study.service';
import { StudyStatisticsController } from './study/study-statistics.controller';
import { StudyStatisticsService } from './study/study-statistics.service';
import { StudySimulationController } from './study/study-simulation.controller';
import { StudySimulationService } from './study/study-simulation.service';
import { ClozeController } from './cloze/cloze.controller';
import { ClozeService } from './cloze/cloze.service';
import { TodayController } from './today/today.controller';
import { TodayService } from './today/today.service';

@Module({ controllers: [TaxonomyController], providers: [TaxonomyService], exports: [TaxonomyService] })
export class TaxonomyModule {}
@Module({ imports: [TaxonomyModule], controllers: [ProfileController], providers: [ProfileService], exports: [ProfileService] })
export class ProfileModule {}
@Module({ controllers: [LexicalSensesController], providers: [LexicalSensesService, PrismaMeaningCatalog, { provide: MEANING_CATALOG, useExisting: PrismaMeaningCatalog }], exports: [LexicalSensesService, MEANING_CATALOG] })
export class VocabularyModule {}
@Module({ controllers: [ExerciseGenerationInputController], providers: [ExerciseGenerationInputService], exports: [ExerciseGenerationInputService] })
export class ExerciseInputModule {}
@Module({ providers: [FsrsService], exports: [FsrsService] })
export class FsrsModule {}
@Module({ imports: [FsrsModule], controllers: [StudyController], providers: [StudyService], exports: [StudyService] })
export class StudyModule {}
@Module({ imports: [FsrsModule], controllers: [StudyStatisticsController, StudySimulationController], providers: [StudyStatisticsService, StudySimulationService] })
export class ProgressModule {}
@Module({ imports: [ExerciseInputModule], providers: [{ provide: EXERCISE_GENERATOR, useFactory: (prisma: PrismaService, input: ExerciseGenerationInputService) => new ExerciseGenerator(prisma, input), inject: [PrismaService, ExerciseGenerationInputService] }], exports: [EXERCISE_GENERATOR] })
export class ExerciseGenerationModule {}
@Module({ imports: [ExerciseGenerationModule, FsrsModule, StudyModule], controllers: [ClozeController], providers: [ClozeService], exports: [ClozeService] })
export class ClozeModule {}
@Module({ imports: [StudyModule, ClozeModule, VocabularyModule], controllers: [TodayController], providers: [TodayService] })
export class TodayModule {}
