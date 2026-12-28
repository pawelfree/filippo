import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FsrsOptimizerService } from '../src/fsrs/fsrs-optimizer.service';
import { FsrsOptimizerController } from '../src/fsrs/fsrs-optimizer.controller';

test('optimizer fits FSRS-7 weights and evaluates later reviews without writing', async () => {
  const rows = Array.from({ length: 180 }, (_, i) => [
    { lexicalSenseId: `card-${i}`, rating: 3, reviewedAt: new Date(Date.UTC(2026, 0, 1, 0, i)), revlogJson: JSON.stringify({ state: 0 }) },
    { lexicalSenseId: `card-${i}`, rating: i % 4 === 0 ? 1 : 3, reviewedAt: new Date(Date.UTC(2026, 0, 3, 0, i)), revlogJson: JSON.stringify({ state: 2 }) },
  ]).flat().sort((a, b) => a.reviewedAt.getTime() - b.reviewedAt.getTime());
  const prisma = { fsrsReview: { findMany: async () => rows }, fsrsConfigRevision: { findFirst: async () => ({ revision: 3, modelVersion: 'FSRS-7', overridesJson: '{}' }) } };
  const service = new FsrsOptimizerService(prisma as never);
  const result = await service.analyze();
  assert.equal(result.weights.length, 34);
  assert.equal(result.reviews, 360);
  assert.ok(result.trainCount >= 100 && result.testCount >= 30);
  assert.ok(Number.isFinite(result.before) && Number.isFinite(result.after));
});

test('optimizer rejects insufficient history and application preserves other overrides', async () => {
  const service = new FsrsOptimizerService({ fsrsReview: { findMany: async () => [] } } as never);
  await assert.rejects(() => service.analyze(), /Brak historii/);
  let saved: unknown, revision: unknown;
  const fsrs = { getConfig: async () => ({ revision: 4, overrides: { desiredRetention: 0.92 } }), updateConfig: async (value: unknown, expected: unknown) => { saved = value; revision = expected; } };
  const controller = new FsrsOptimizerController(service, fsrs as never);
  const weights = Array(34).fill(1);
  await controller.apply({ revision: 4, weights });
  assert.deepEqual(saved, { desiredRetention: 0.92, weights });
  assert.equal(revision, 4);
  await assert.rejects(() => controller.apply({ revision: '4', weights }), /Niepoprawna/);
});
