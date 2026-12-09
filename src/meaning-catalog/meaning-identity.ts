import { createHash } from 'node:crypto';
import type { SenseRecord } from './meaning.types';
export const normalize = (value: string): string => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('it');
export const identity = (record: SenseRecord): string => createHash('sha256').update([
  normalize(record.lexical_item_it), normalize(record.part_of_speech), normalize(record.definition_it),
].join('\u0000')).digest('hex');

