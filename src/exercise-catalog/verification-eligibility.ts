import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';

export function exerciseFingerprint(record: { contentJson: string; lexicalSenseId: string; position: number; lexicalSense: { lexicalItem: string; definition: string } }) {
  return createHash('sha256').update(JSON.stringify([record.contentJson, record.lexicalSenseId, record.position, record.lexicalSense.lexicalItem, record.lexicalSense.definition])).digest('hex');
}

export async function hasUnverifiedExercises(db: Prisma.TransactionClient, createdAfter?: Date) {
  const rows = await db.clozeExercise.findMany({ where: createdAfter ? { createdAt: { gt: createdAfter } } : undefined,
    select: { contentJson: true, lexicalSenseId: true, position: true, lexicalSense: { select: { lexicalItem: true, definition: true } }, verification: { select: { contentHash: true } } } });
  return rows.some((row) => !row.verification || row.verification.contentHash !== exerciseFingerprint(row));
}

/** SQL equivalent of exerciseFingerprint, for a ClozeExercise aliased as e. */
export function verifiedExercise(table: (name: string) => Prisma.Sql) {
  return Prisma.sql`EXISTS (SELECT 1 FROM ${table('ExerciseVerification')} v
    JOIN ${table('LexicalSense')} s ON s.id = e."lexicalSenseId"
    WHERE v."exerciseId" = e.id AND v.status IN ('ok', 'manual')
      AND v."contentHash" = encode(sha256(convert_to(
        '[' || to_json(e."contentJson")::text || ',' || to_json(e."lexicalSenseId")::text || ',' ||
        to_json(e.position)::text || ',' || to_json(s."lexicalItem")::text || ',' || to_json(s.definition)::text || ']', 'UTF8')), 'hex'))`;
}
