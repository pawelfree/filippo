import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'node:path';
import { DatabaseModule } from './database/database.module';
import { ClozeModule, ExerciseInputModule, FsrsModule, ProfileModule, ProgressModule, StudyModule, TaxonomyModule, TodayModule, VocabularyModule, VerificationModule } from './features.module';

@Module({
  imports: [DatabaseModule, TaxonomyModule, ProfileModule, VocabularyModule, ExerciseInputModule, FsrsModule, StudyModule, ProgressModule, ClozeModule, TodayModule, VerificationModule, ServeStaticModule.forRoot(
    { rootPath: join(process.cwd(), 'dist', 'browser'), serveRoot: '/assets' },
    { rootPath: join(process.cwd(), 'public') },
  )],
})
export class AppModule {}
