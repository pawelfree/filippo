import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ProfileController } from '../src/profile/profile.controller';
import { ProfileService } from '../src/profile/profile.service';
import { TaxonomyController } from '../src/taxonomy/taxonomy.controller';
import { TaxonomyService } from '../src/taxonomy/taxonomy.service';
import { PrismaService } from '../src/database/prisma.service';
import { ClozeService } from '../src/cloze/cloze.service';
import { EXERCISE_GENERATOR } from '../src/exercise-generation/exercise-generator.port';
import { FsrsService } from '../src/fsrs/fsrs.service';
import { StudyService } from '../src/study/study.service';
import { TodayService } from '../src/today/today.service';
import { MEANING_CATALOG } from '../src/meaning-catalog/meaning-catalog.port';

@Module({
  controllers: [TaxonomyController, ProfileController],
  providers: [TaxonomyService, ProfileService, { provide: PrismaService, useValue: { $queryRaw: async () => [] } }],
})
class ProfileContextModule {}

test('ProfileService receives TaxonomyService in the Nest container', async () => {
  const app = await NestFactory.createApplicationContext(ProfileContextModule, { logger: false });

  try {
    const profileService = app.get(ProfileService);
    assert.ok((await profileService.getProfile()).competencies.length > 0);
    assert.ok(app.get(ProfileController));
    assert.ok(app.get(TaxonomyController));
  } finally {
    await app.close();
  }
});

const generated = { results: [] };
const calls: string[][] = [];
@Module({
  providers: [
    ClozeService,
    { provide: PrismaService, useValue: { clozeSession: { updateMany: async () => ({ count: 0 }), findFirst: async () => null } } },
    { provide: FsrsService, useValue: {} },
    { provide: StudyService, useValue: {} },
    { provide: EXERCISE_GENERATOR, useValue: { generate: async (ids: string[]) => { calls.push(ids); return generated; } } },
  ],
})
class SubstituteExerciseGeneratorModule {}

test('cloze uses a substituted exercise generator through its port', async () => {
  const app = await NestFactory.createApplicationContext(SubstituteExerciseGeneratorModule, { logger: false });
  try {
    const service = app.get(ClozeService);
    const result = await (service as unknown as { generate(ids: string[]): Promise<unknown> }).generate(['sense-1']);
    assert.deepEqual(result, generated);
    assert.deepEqual(calls, [['sense-1']]);
  } finally { await app.close(); }
});

@Module({ providers: [TodayService,
  { provide: StudyService, useValue: { overview: async () => ({ dueCount: 2 }) } },
  { provide: ClozeService, useValue: { activeSession: async () => null } },
  { provide: MEANING_CATALOG, useValue: { count: async () => 17 } },
] })
class SubstituteMeaningCatalogModule {}

test('today overview uses a substituted meaning catalog', async () => {
  const app = await NestFactory.createApplicationContext(SubstituteMeaningCatalogModule, { logger: false });
  try { assert.deepEqual(await app.get(TodayService).getToday(), { dueCount: 2, activeSession: null, vocabularyCount: 17 }); }
  finally { await app.close(); }
});
