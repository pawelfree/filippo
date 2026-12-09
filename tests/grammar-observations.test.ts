import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readGrammarProfile, recordGrammarObservation } from '../src/profile/grammar-observations';
import type { CompetenceProfile } from '../src/profile/profile.types';
import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';

test('grammar observations apply agreed weights and rebuild the profile without changing the baseline', async () => {
  const rows: any[] = [];
  const tx = { $executeRaw: async (_strings: TemplateStringsArray, eventId: string, taxonomyNodeId: string, outcome: string, weight: number, mistakeCount: number, observedAt: string) => { rows.push({ eventId, taxonomyNodeId, outcome, weight, mistakeCount, observedAt }); return 1; } };
  const baseline = JSON.parse(readFileSync(join(process.cwd(), '.ai/docs/competence_profile/profile.json'), 'utf8')) as CompetenceProfile;
  const target = baseline.competencies[0];
  for (const [i, correct, mistakeCount] of [[1, true, 0], [2, true, 1], [3, true, 2], [4, false, 0]] as const) {
    await recordGrammarObservation(tx as never, { eventId: `event-${i}`, taxonomyNodeId: target.taxonomy_node_id, correct, mistakeCount, observedAt: new Date(`2026-12-09T12:00:0${i}.000Z`) });
  }
  assert.deepEqual(rows.map(({ outcome, weight }) => [outcome, weight]), [['correct', 1], ['incorrect', 0.5], ['incorrect', 1], ['incorrect', 1]]);
  const result = await readGrammarProfile({ $queryRaw: async () => rows } as never, baseline);
  const updated = result.competencies[0];
  assert.equal(updated.alpha, target.alpha + 1);
  assert.equal(updated.beta, target.beta + 2.5);
  assert.equal(updated.performance.first_attempts, target.performance.first_attempts + 4);
  assert.equal(updated.performance.first_attempt_correct, target.performance.first_attempt_correct + 1);
  assert.equal(updated.assessment.evidence_count, target.assessment.evidence_count + 4);
  assert.equal(updated.mastery, updated.alpha / (updated.alpha + updated.beta));
  const ajv = new Ajv2020({ allErrors: true }); addFormats(ajv);
  const schema = JSON.parse(readFileSync(join(process.cwd(), '.ai/docs/competence_profile/profile.schema.json'), 'utf8'));
  const validate = ajv.compile(schema);
  assert.equal(validate(result), true, JSON.stringify(validate.errors));
  assert.notEqual(updated, target);
  assert.equal((await readGrammarProfile({ $queryRaw: async () => rows } as never, baseline)).competencies[0].beta, updated.beta);
});
