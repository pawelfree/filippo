import { Module } from '@nestjs/common';
import { TaxonomyController } from './taxonomy/taxonomy.controller';
import { TaxonomyService } from './taxonomy/taxonomy.service';
import { GRAMMAR_TAXONOMY, type GrammarTaxonomyPort } from './taxonomy/taxonomy.port';
import { GRAMMAR_PROFILE, type GrammarProfilePort } from './profile/profile.port';
import { ProfileTaxonomyContext } from './profile/profile-taxonomy-context';
import { ProfileController } from './profile/profile.controller';
import { ProfileService } from './profile/profile.service';
import { LexicalSensesController } from './lexical-senses/lexical-senses.controller';
import { LexicalSensesService } from './lexical-senses/lexical-senses.service';
import { PhotoRecognitionService } from './lexical-senses/photo-recognition.service';
import { PhotoJobsService } from './lexical-senses/photo-jobs.service';
import { MEANING_RESULT_LOG, type MeaningResultLogPort } from './meaning-generation/meaning-result-log.port';
import { PrismaMeaningResultLog } from './meaning-generation/prisma-meaning-result-log';
import { MEANING_JOB_STORE } from './meaning-generation/meaning-job-store.port';
import { PrismaMeaningJobStore } from './meaning-generation/prisma-meaning-job-store';
import { MEANING_GENERATOR } from './meaning-generation/meaning-generator.port';
import { MeaningGenerationWorker } from './meaning-generation/meaning-generation.worker';
import { OpenAiMeaningGenerator } from './meaning-generation/openai-meaning-generator';
import { ExerciseGenerationInputController } from './exercise-generation-input/exercise-generation-input.controller';
import { ExerciseGenerationInputService } from './exercise-generation-input/exercise-generation-input.service';
import { EXERCISE_INPUT, type ExerciseInputPort } from './exercise-generation-input/exercise-input.port';
import { GENERATION_CONTEXT, type GenerationContextPort } from './exercise-generation/generation-context.port';
import { ExerciseGenerator } from './exercise-generation/openai-exercise-generator';
import { EXERCISE_JOB_STORE } from './exercise-generation/exercise-job-store.port';
import { PrismaExerciseJobStore } from './cloze/prisma-exercise-job-store';
import { ExerciseGenerationWorker } from './exercise-generation/exercise-generation.worker';
import { PrismaBackgroundBatchStore } from './exercise-generation/prisma-background-batch-store';
import { EXERCISE_GENERATOR } from './exercise-generation/exercise-generator.port';
import { PrismaService } from './database/prisma.service';
import { MEANING_CATALOG, type MeaningCatalogPort } from './meaning-catalog/meaning-catalog.port';
import { ANSWER_EVALUATOR } from './answer-evaluation/answer-evaluator.port';
import { DefaultAnswerEvaluator } from './answer-evaluation/default-answer-evaluator';
import { EXERCISE_VALIDATOR, type ExerciseValidatorPort } from './exercise-catalog/exercise-validator.port';
import { ExerciseContentValidator } from './exercise-catalog/exercise-content';
import { EXERCISE_CATALOG } from './exercise-catalog/exercise-catalog.port';
import { PrismaExerciseCatalog } from './exercise-catalog/prisma-exercise-catalog';
import { PrismaMeaningCatalog } from './meaning-catalog/prisma-meaning-catalog';
import { FsrsService } from './fsrs/fsrs.service';
import { FsrsConfigController } from './fsrs/fsrs-config.controller';
import { FsrsOptimizerController, FsrsOptimizerService } from './fsrs/fsrs-optimizer.controller';
import { REVIEW_SCHEDULER } from './review-scheduler/review-scheduler.port';
import { FsrsReviewScheduler } from './review-scheduler/fsrs-review-scheduler';
import { GRAMMAR_OBSERVATIONS } from './profile/grammar-profile.port';
import { GrammarObservationsAdapter } from './profile/grammar-observations.adapter';
import { StudyController } from './study/study.controller';
import { StudyService } from './study/study.service';
import { STUDY_AVAILABILITY } from './study/study-availability.port';
import { PrismaStudyAvailability } from './study/prisma-study-availability';
import { STUDY_QUEUE } from './study/study-queue.port';
import { CLOZE_ASSIGNMENT } from './cloze/cloze-assignment.port';
import { STUDY_OVERVIEW } from './study/study-overview.port';
import { CLOZE_RESET } from './cloze/cloze-reset.port';
import { PrismaClozeReset } from './cloze/prisma-cloze-reset';
import { ACTIVE_ASSIGNMENT } from './cloze/active-assignment.port';
import { STUDY_SELECTION } from './study/study-selection.port';
import { StudyStatisticsController } from './study/study-statistics.controller';
import { StudyStatisticsService } from './study/study-statistics.service';
import { STATISTICS_ENGINE, SIMULATION_ENGINE } from './study/progress-analytics.port';
import { PROGRESS_READ_MODEL } from './progress/progress-read-model.port';
import { PrismaProgressReadModel } from './progress/prisma-progress-read-model';
import { FsrsStatisticsAdapter } from './fsrs/fsrs-statistics.adapter';
import { FsrsSimulationAdapter } from './fsrs/fsrs-simulation.adapter';
import { StudySimulationController } from './study/study-simulation.controller';
import { StudySimulationService } from './study/study-simulation.service';
import { ClozeController } from './cloze/cloze.controller';
import { ClozeService } from './cloze/cloze.service';
import { TodayController } from './today/today.controller';
import { TodayService } from './today/today.service';
import { ReportOverviewController } from './verification/report-overview.controller';
import { ExerciseVerificationController } from './verification/exercise-verification.controller';
import { ExerciseVerificationService } from './verification/exercise-verification.service';
import { VerificationJobService } from './verification/verification-job.service';

@Module({ controllers: [TaxonomyController], providers: [TaxonomyService, { provide: GRAMMAR_TAXONOMY, useExisting: TaxonomyService }], exports: [GRAMMAR_TAXONOMY] })
export class TaxonomyModule {}
@Module({ imports: [TaxonomyModule], controllers: [ProfileController], providers: [ProfileService, GrammarObservationsAdapter, { provide: GRAMMAR_OBSERVATIONS, useExisting: GrammarObservationsAdapter }, { provide: GRAMMAR_PROFILE, useExisting: ProfileService }, { provide: GENERATION_CONTEXT, useFactory: (profile: GrammarProfilePort, taxonomy: GrammarTaxonomyPort) => new ProfileTaxonomyContext(profile, taxonomy), inject: [GRAMMAR_PROFILE, GRAMMAR_TAXONOMY] }], exports: [GRAMMAR_PROFILE, GRAMMAR_OBSERVATIONS, GENERATION_CONTEXT] })
export class ProfileModule {}
@Module({ providers: [PrismaMeaningCatalog, { provide: MEANING_CATALOG, useExisting: PrismaMeaningCatalog }], exports: [MEANING_CATALOG] })
export class MeaningCatalogModule {}
@Module({ imports: [MeaningCatalogModule], providers: [MeaningGenerationWorker, PrismaMeaningJobStore, PrismaMeaningResultLog, { provide: MEANING_RESULT_LOG, useExisting: PrismaMeaningResultLog }, { provide: MEANING_JOB_STORE, useExisting: PrismaMeaningJobStore }, { provide: MEANING_GENERATOR, useFactory: (catalog: MeaningCatalogPort, log: MeaningResultLogPort) => new OpenAiMeaningGenerator(catalog, log), inject: [MEANING_CATALOG, MEANING_RESULT_LOG] }], exports: [MEANING_JOB_STORE, MEANING_GENERATOR, MeaningGenerationWorker] })
export class MeaningGenerationModule {}
@Module({ imports: [MeaningCatalogModule, MeaningGenerationModule], controllers: [LexicalSensesController], providers: [LexicalSensesService, PhotoRecognitionService, PhotoJobsService], exports: [MeaningCatalogModule, MeaningGenerationModule, PhotoJobsService] })
export class VocabularyModule {}
@Module({ imports: [MeaningCatalogModule], controllers: [ExerciseGenerationInputController], providers: [ExerciseGenerationInputService, { provide: EXERCISE_INPUT, useExisting: ExerciseGenerationInputService }], exports: [EXERCISE_INPUT] })
export class ExerciseInputModule {}
@Module({ imports: [MeaningCatalogModule], controllers: [FsrsConfigController, FsrsOptimizerController], providers: [FsrsService, FsrsOptimizerService, FsrsReviewScheduler, PrismaProgressReadModel, { provide: PROGRESS_READ_MODEL, useExisting: PrismaProgressReadModel }, FsrsStatisticsAdapter, FsrsSimulationAdapter, { provide: REVIEW_SCHEDULER, useExisting: FsrsReviewScheduler }, { provide: STATISTICS_ENGINE, useExisting: FsrsStatisticsAdapter }, { provide: SIMULATION_ENGINE, useExisting: FsrsSimulationAdapter }], exports: [REVIEW_SCHEDULER, STATISTICS_ENGINE, SIMULATION_ENGINE] })
export class FsrsModule {}
@Module({ imports: [TaxonomyModule, ProfileModule], providers: [PrismaExerciseCatalog, { provide: EXERCISE_CATALOG, useExisting: PrismaExerciseCatalog }, { provide: EXERCISE_VALIDATOR, useFactory: (taxonomy: GrammarTaxonomyPort, profile: GrammarProfilePort) => new ExerciseContentValidator(taxonomy.getAll(), profile.baseline()), inject: [GRAMMAR_TAXONOMY, GRAMMAR_PROFILE] }], exports: [EXERCISE_CATALOG, EXERCISE_VALIDATOR] })
export class ExerciseCatalogModule {}
@Module({ imports: [FsrsModule, MeaningCatalogModule, ExerciseCatalogModule], controllers: [StudyController], providers: [PrismaClozeReset, { provide: CLOZE_RESET, useExisting: PrismaClozeReset }, PrismaStudyAvailability, { provide: STUDY_AVAILABILITY, useExisting: PrismaStudyAvailability }, StudyService, { provide: STUDY_QUEUE, useExisting: StudyService }, { provide: STUDY_SELECTION, useExisting: StudyService }, { provide: STUDY_OVERVIEW, useFactory: (study: StudyService) => ({ overview: () => study.clozeOverview() }), inject: [StudyService] }], exports: [STUDY_QUEUE, STUDY_SELECTION, STUDY_OVERVIEW, STUDY_AVAILABILITY] })
export class StudyModule {}
@Module({ imports: [FsrsModule], controllers: [StudyStatisticsController, StudySimulationController], providers: [StudyStatisticsService, StudySimulationService] })
export class ProgressModule {}
@Module({ imports: [ExerciseInputModule, ProfileModule, ExerciseCatalogModule], providers: [{ provide: EXERCISE_GENERATOR, useFactory: (input: ExerciseInputPort, source: GenerationContextPort, validator: ExerciseValidatorPort) => new ExerciseGenerator(input, source, validator), inject: [EXERCISE_INPUT, GENERATION_CONTEXT, EXERCISE_VALIDATOR] }], exports: [EXERCISE_GENERATOR] })
export class ExerciseGenerationModule {}
@Module({ imports: [ExerciseGenerationModule, ExerciseCatalogModule, ExerciseInputModule], providers: [ExerciseGenerationWorker, PrismaBackgroundBatchStore, PrismaExerciseJobStore, { provide: EXERCISE_JOB_STORE, useExisting: PrismaExerciseJobStore }], exports: [ExerciseGenerationWorker, PrismaBackgroundBatchStore, ExerciseGenerationModule] })
export class ExerciseJobsModule {}
@Module({ providers: [DefaultAnswerEvaluator, { provide: ANSWER_EVALUATOR, useExisting: DefaultAnswerEvaluator }], exports: [ANSWER_EVALUATOR] })
export class AnswerEvaluationModule {}
@Module({ imports: [ExerciseJobsModule, ExerciseCatalogModule, FsrsModule, StudyModule, ProfileModule, MeaningCatalogModule, AnswerEvaluationModule], controllers: [ClozeController], providers: [ClozeService, { provide: CLOZE_ASSIGNMENT, useExisting: ClozeService }, { provide: ACTIVE_ASSIGNMENT, useExisting: ClozeService }], exports: [CLOZE_ASSIGNMENT, ACTIVE_ASSIGNMENT] })
export class ClozeModule {}
@Module({ imports: [StudyModule, ClozeModule, MeaningCatalogModule], controllers: [TodayController], providers: [TodayService] })
export class TodayModule {}

@Module({ imports: [ExerciseCatalogModule], controllers: [ExerciseVerificationController, ReportOverviewController], providers: [ExerciseVerificationService, VerificationJobService], exports: [VerificationJobService] })
export class VerificationModule {}
