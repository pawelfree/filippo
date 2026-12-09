import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const rules = [
  { file: 'src/study/study.service.ts', forbidden: [/\b(?:db|tx|this\.prisma)\.(?:fsrsState|fsrsReview|fsrsConfigRevision|lexicalSense|clozeSession|clozeAttempt|clozeExerciseUsage)\b/, /from ['"]ts-fsrs['"]/] },
  { file: 'src/cloze/cloze.service.ts', forbidden: [/\b(?:tx|this\.prisma)\.(?:fsrsReview|fsrsState|clozeExercise|clozeExerciseUsage|lexicalSense)\b/, /from ['"]\.\.\/fsrs\/fsrs\.service['"]/] },
  { file: 'src/exercise-generation/exercise-generation.worker.ts', forbidden: [/\b(?:tx|this\.prisma)\./, /from ['"]@prisma\/client['"]/] },
  { file: 'src/meaning-generation/openai-meaning-generator.ts', forbidden: [/from ['"]@prisma\/client['"]/, /from ['"]\.\.\/database\/prisma\.service['"]/] },
  { file: 'src/exercise-generation/openai-exercise-generator.ts', forbidden: [/from ['"]@prisma\/client['"]/, /from ['"]ts-fsrs['"]/, /from ['"]\.\.\/database\/prisma\.service['"]/] },
  { file: 'src/cloze/prisma-cloze-reset.ts', forbidden: [/\bdb\.(?:clozeExercise|clozeExerciseUsage|fsrsState|fsrsReview|lexicalSense)\b/] },
  { file: 'src/fsrs/fsrs-statistics.adapter.ts', forbidden: [/\b(?:tx|this\.prisma)\./, /from ['"]@prisma\/client['"]/] },
  { file: 'src/fsrs/fsrs-simulation.adapter.ts', forbidden: [/\b(?:tx|this\.prisma)\./, /from ['"]@prisma\/client['"]/] },
  { file: 'src/meaning-generation/meaning-generation.worker.ts', forbidden: [/\b(?:tx|this\.prisma)\./, /from ['"]@prisma\/client['"]/] },
  { file: 'src/exercise-generation-input/exercise-generation-input.service.ts', forbidden: [/\b(?:tx|this\.prisma)\./, /from ['"]@prisma\/client['"]/] },
  { file: 'src/fsrs/fsrs.service.ts', forbidden: [/\btx\.lexicalSense\b/] },
  { file: 'src/study/study-statistics.service.ts', forbidden: [/from ['"]ts-fsrs['"]/, /from ['"]@prisma\/client['"]/] },
  { file: 'src/study/study-simulation.service.ts', forbidden: [/from ['"]ts-fsrs['"]/, /from ['"]@prisma\/client['"]/] },
  { file: 'src/today/today.service.ts', forbidden: [/from ['"]\.\.\/(?:study\/study\.service|cloze\/cloze\.service|database\/prisma\.service)['"]/] },
  { file: 'src/lexical-senses/lexical-senses.service.ts', forbidden: [/\b(?:tx|this\.prisma)\.(?:lexicalSense|lexicalSenseGenerationJob|lexicalSenseGenerationProposal)\b/, /from ['"]\.\.\/meaning-generation\/openai-meaning-generator['"]/] },
];
function violations(source: string, forbidden: RegExp[]) { return forbidden.filter((rule) => rule.test(source)); }

test('enforces module boundaries that have been extracted', async () => {
  for (const rule of rules) assert.deepEqual(violations(await readFile(rule.file, 'utf8'), rule.forbidden), [], rule.file);
  assert.equal(violations('await tx.fsrsReview.findMany()', rules[1].forbidden).length, 1);
});

test('backend imports contain no cycles', async () => {
  const { readdir } = await import('node:fs/promises');
  const { dirname, join, relative, resolve } = await import('node:path');
  const root = resolve(process.cwd(), 'src');
  async function files(directory: string): Promise<string[]> {
    const entries = await readdir(directory, { withFileTypes: true });
    const nested = await Promise.all(entries.map((entry) => entry.isDirectory() ? (entry.name === 'browser' ? Promise.resolve([]) : files(join(directory, entry.name))) : Promise.resolve(entry.name.endsWith('.ts') ? [join(directory, entry.name)] : [])));
    return nested.flat();
  }
  const paths = await files(root);
  const known = new Set(paths);
  const edges = new Map<string, string[]>();
  for (const file of paths) {
    const source = await readFile(file, 'utf8');
    const imports = [...source.matchAll(/(?:from\s+|import\s*)['"](\.[^'"]+)['"]/g)].map((match) => resolve(dirname(file), `${match[1]}.ts`)).filter((path) => known.has(path));
    edges.set(file, imports);
  }
  const visited = new Set<string>();
  const visiting = new Set<string>();
  function visit(file: string, chain: string[]) {
    assert.equal(visiting.has(file), false, `Cykl importów: ${[...chain, file].map((path) => relative(root, path)).join(' → ')}`);
    if (visited.has(file)) return;
    visiting.add(file);
    for (const dependency of edges.get(file) ?? []) visit(dependency, [...chain, file]);
    visiting.delete(file);
    visited.add(file);
  }
  for (const file of paths) visit(file, []);
});
