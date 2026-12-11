import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ProfileController } from '../src/profile/profile.controller';
import { ProfileService } from '../src/profile/profile.service';
import { TaxonomyController } from '../src/taxonomy/taxonomy.controller';
import { TaxonomyService } from '../src/taxonomy/taxonomy.service';
import { GRAMMAR_TAXONOMY } from '../src/taxonomy/taxonomy.port';
import { PrismaService } from '../src/database/prisma.service';
import { ClozeService } from '../src/cloze/cloze.service';
import { EXERCISE_GENERATOR } from '../src/exercise-generation/exercise-generator.port';
import { FsrsService } from '../src/fsrs/fsrs.service';
import { StudyService } from '../src/study/study.service';
import { STUDY_OVERVIEW } from '../src/study/study-overview.port';
import { ACTIVE_ASSIGNMENT } from '../src/cloze/active-assignment.port';
import { CLOZE_RESET } from '../src/cloze/cloze-reset.port';
import { STUDY_SELECTION } from '../src/study/study-selection.port';
import { STUDY_AVAILABILITY } from '../src/study/study-availability.port';
import { REVIEW_SCHEDULER } from '../src/review-scheduler/review-scheduler.port';
import { EXERCISE_JOB_RUNNER } from '../src/exercise-generation/exercise-job-runner.port';
import { ExerciseGenerationWorker } from '../src/exercise-generation/exercise-generation.worker';
import { EXERCISE_VALIDATOR } from '../src/exercise-catalog/exercise-validator.port';
import { EXERCISE_CATALOG } from '../src/exercise-catalog/exercise-catalog.port';
import { GRAMMAR_OBSERVATIONS } from '../src/profile/grammar-profile.port';
import { TodayService } from '../src/today/today.service';
import { MEANING_CATALOG } from '../src/meaning-catalog/meaning-catalog.port';
import { LexicalSensesService } from '../src/lexical-senses/lexical-senses.service';
import { MEANING_JOB_STORE } from '../src/meaning-generation/meaning-job-store.port';
import { MEANING_GENERATOR } from '../src/meaning-generation/meaning-generator.port';

@Module({
  controllers: [TaxonomyController, ProfileController],
  providers: [TaxonomyService, { provide: GRAMMAR_TAXONOMY, useExisting: TaxonomyService }, ProfileService, { provide: PrismaService, useValue: { grammarObservation: { findMany: async () => [] } } }],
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

@Module({ providers: [TodayService,
  { provide: STUDY_OVERVIEW, useValue: { overview: async () => ({ dueCount: 2 }) } },
  { provide: ACTIVE_ASSIGNMENT, useValue: { active: async () => null } },
  { provide: MEANING_CATALOG, useValue: { count: async () => 17 } },
] })
class SubstituteMeaningCatalogModule {}

test('today overview uses a substituted meaning catalog', async () => {
  const app = await NestFactory.createApplicationContext(SubstituteMeaningCatalogModule, { logger: false });
  try { assert.deepEqual(await app.get(TodayService).getToday(), { dueCount: 2, activeAssignment: null, vocabularyCount: 17 }); }
  finally { await app.close(); }
});

@Module({ providers: [LexicalSensesService,
  { provide: MEANING_JOB_STORE, useValue: {} },
  { provide: PrismaService, useValue: {} },
  { provide: MEANING_CATALOG, useValue: { findInputs: async () => [[]], list: async () => ({ items: [], page: 1, pageSize: 10, total: 0, totalPages: 1 }) } },
  { provide: MEANING_GENERATOR, useValue: { generate: async (items: string[]) => ({ lexical_senses: [], deferred: [], coverage: items.map((input_form_it) => ({ input_form_it })), validationWarnings: [] }) } },
] })
class SubstituteMeaningGenerationModule {}

test('meaning processing uses substituted catalog and generator', async () => {
  const app = await NestFactory.createApplicationContext(SubstituteMeaningGenerationModule, { logger: false });
  try {
    const service = app.get(LexicalSensesService);
    const checked = await service.check({ items: ['tregua'] });
    assert.deepEqual(checked.items, [{ input: 'tregua', existing: [] }]);
    assert.deepEqual((await service.generate(['tregua'])).coverage, [{ input_form_it: 'tregua' }]);
    assert.equal((await service.list()).total, 0);
  } finally { await app.close(); }
});

@Module({ providers: [StudyService,
  { provide: STUDY_AVAILABILITY, useValue: {} },
  { provide: EXERCISE_VALIDATOR, useValue: { valid: () => true } },
  { provide: PrismaService, useValue: { studyAttempt: { findMany: async () => [] } } },
  { provide: CLOZE_RESET, useValue: {} },
  { provide: EXERCISE_CATALOG, useValue: {} },
  { provide: MEANING_CATALOG, useValue: { count: async () => 1, newMeaningIds: async () => ['m1'], nextNewMeaning: async () => ({ id: 'm1', lexicalItem: 'tregua', definition: 'przerwa', detailsJson: null }), studyMeanings: async () => [] } },
  { provide: REVIEW_SCHEDULER, useValue: { prepare: async () => {}, due: async () => [], futureDue: async () => null, allScheduled: async () => [], revision: async () => 1, assertComplete: async () => {} } },
] })
class SubstituteStudySchedulerModule {}

test('study selection uses substituted scheduler and meaning catalog', async () => {
  const app = await NestFactory.createApplicationContext(SubstituteStudySchedulerModule, { logger: false });
  try { assert.deepEqual(await app.get(StudyService).selectForCloze(1, 'new'), [{ lexicalSenseId: 'm1', kind: 'new' }]); }
  finally { await app.close(); }
});
