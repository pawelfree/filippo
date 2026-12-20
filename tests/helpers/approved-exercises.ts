import type { PrismaClient } from './neon-test-database';
import { exerciseFingerprint } from '../../src/exercise-catalog/verification-eligibility';

export async function approveExercises(prisma: PrismaClient) {
  const rows = await prisma.clozeExercise.findMany({ include: { lexicalSense: true } });
  for (const row of rows) await prisma.exerciseVerification.upsert({ where: { exerciseId: row.id }, create: { exerciseId: row.id, contentHash: exerciseFingerprint(row), status: 'ok' }, update: { contentHash: exerciseFingerprint(row), status: 'ok' } });
}
