import 'dotenv/config';
import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DatabaseModule } from '../database/database.module';
import { ExerciseCatalogModule, ExerciseInputModule, ExerciseJobsModule, MeaningGenerationModule, StudyModule } from '../features.module';
import { PhotoRecognitionService } from '../lexical-senses/photo-recognition.service';
import { PhotoJobsService } from '../lexical-senses/photo-jobs.service';
import { taskSettings } from './task-settings';
import { BackgroundTaskController } from './worker.controller';
import { BackgroundTaskWorker } from './worker.service';
import { CloudExerciseBatchService } from './exercise-batch.service';
import { ExerciseVerificationService } from '../verification/exercise-verification.service';
import { VerificationJobService } from '../verification/verification-job.service';

@Module({ imports: [DatabaseModule, MeaningGenerationModule, ExerciseJobsModule, ExerciseCatalogModule, ExerciseInputModule, StudyModule], controllers: [BackgroundTaskController], providers: [BackgroundTaskWorker, CloudExerciseBatchService, PhotoRecognitionService, PhotoJobsService, ExerciseVerificationService, VerificationJobService] })
export class WorkerModule {}

async function bootstrap() {
  taskSettings();
  const app = await NestFactory.create(WorkerModule);
  await app.listen(Number(process.env.PORT) || 3000, '0.0.0.0');
}
if (require.main === module) void bootstrap().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
