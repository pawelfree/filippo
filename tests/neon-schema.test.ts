import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTestDatabase, cleanupTestDatabase, PrismaClient } from './helpers/neon-test-database';

test('PostgreSQL migration creates an empty schema with foreign-key constraints', async () => {
  await createTestDatabase();
  const prisma = new PrismaClient();
  try {
    assert.equal(await prisma.lexicalSense.count(), 0);
    assert.equal(await prisma.fsrsReview.count(), 0);
    await assert.rejects(() => prisma.clozeExercise.create({ data: { lexicalSenseId: 'missing', position: 1, contentJson: '{}' } }));
    const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'prova', definition: 'test' } });
    await prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: '{}' } });
    await assert.rejects(() => prisma.clozeExercise.create({ data: { lexicalSenseId: sense.id, position: 1, contentJson: '{}' } }));
  } finally { await prisma.$disconnect(); await cleanupTestDatabase(); }
});

test('generation jobs and assignments remain linked in PostgreSQL', async () => {
  await createTestDatabase();
  const prisma = new PrismaClient();
  try {
    const sense = await prisma.lexicalSense.create({ data: { lexicalItem: 'tregua', definition: 'pausa' } });
    const assignment = await prisma.clozeAssignment.create({ data: { lexicalSenseId: sense.id, kind: 'new' } });
    await prisma.exerciseGenerationJob.create({ data: { assignmentId: assignment.id, lexicalSenseIdsJson: JSON.stringify([sense.id]), status: 'queued' } });
    const stored = await prisma.clozeAssignment.findUniqueOrThrow({ where: { id: assignment.id }, include: { generationJob: true } });
    assert.equal(stored.generationJob?.status, 'queued');
    assert.deepEqual(JSON.parse(stored.generationJob!.lexicalSenseIdsJson), [sense.id]);
  } finally { await prisma.$disconnect(); await cleanupTestDatabase(); }
});
