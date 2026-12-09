import type { LexicalSense } from '@prisma/client';
import Ajv2020 from 'ajv/dist/2020';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { SenseRecord } from './meaning.types';

const skillRoot = join(process.cwd(), '.ai/docs/create-lexical-senses');
const readSkill = (path: string): string => readFileSync(join(skillRoot, path), 'utf8');
const ajv = new Ajv2020({ allErrors: true, strict: false });
export const validateSense = ajv.compile<SenseRecord>(JSON.parse(readSkill('references/lexicalsense.schema.json')));
import { normalize, identity } from './meaning-identity';
export function readStoredDetails(record: LexicalSense): Record<string, unknown> | null {
  if (!record.detailsJson) return null;
  try {
    const data: unknown = JSON.parse(record.detailsJson);
    return data && typeof data === 'object' && !Array.isArray(data) ? data as Record<string, unknown> : null;
  } catch {
    return null;
  }
}

export function parseStored(record: LexicalSense): SenseRecord | null {
  const data = readStoredDetails(record);
  return validateSense(data) ? data : null;
}

export function publicSense(record: LexicalSense): Record<string, unknown> {
  const details = parseStored(record);
  return {
    id: record.id, lexical_item_it: record.lexicalItem, definition_it: record.definition,
    definition_pl: details?.definition_pl, part_of_speech: details?.part_of_speech,
  };
}

export function sameItem(record: LexicalSense, proposal: SenseRecord): boolean {
  return normalize(record.lexicalItem) === normalize(proposal.lexical_item_it);
}

export function equivalent(record: LexicalSense, proposal: SenseRecord): boolean {
  if (!sameItem(record, proposal)) return false;
  const details = parseStored(record);
  if (details?.part_of_speech && details.part_of_speech !== proposal.part_of_speech) return false;
  return record.identityKey === identity(proposal) || (details ? identity(details) === identity(proposal) : normalize(record.definition) === normalize(proposal.definition_it));
}

export function possiblyEquivalent(record: LexicalSense, proposal: SenseRecord): boolean {
  if (!sameItem(record, proposal)) return false;
  const partOfSpeech = parseStored(record)?.part_of_speech;
  return !partOfSpeech || partOfSpeech === proposal.part_of_speech;
}

