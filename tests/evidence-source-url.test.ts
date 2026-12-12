import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evidenceFailures, missingSourceUrlWarning } from '../src/meaning-generation/openai-meaning-rules';
import { LexicalSensesService } from '../src/lexical-senses/lexical-senses.service';

const sense = (locator: string) => ({
  lexical_item_it: 'viandante', part_of_speech: 'noun',
  usage: { register: 'neutral', patterns_it: [], collocations_it: [], constraints_pl: [] }, examples: [],
  evidence: { e1: { source_type: 'dictionary', locator, supports: ['meaning', 'part_of_speech', 'register'] } },
});

test('recognizes full HTTP(S) addresses inside source descriptions but warns for absent or invalid addresses', () => {
  for (const locator of [
    'https://www.treccani.it/vocabolario/viandante/',
    'Treccani, voce: [treccani.it](https://www.treccani.it/vocabolario/viandante/)',
    'Słownik (https://example.org)',
    'Źródło: HTTP://example.org/haslo',
  ]) assert.equal(evidenceFailures(sense(locator) as never).includes(missingSourceUrlWarning), false, locator);
  for (const locator of ['Treccani, viandante', 'ftp://example.org', 'https://', 'nothttps://example.org']) {
    assert.equal(evidenceFailures(sense(locator) as never).includes(missingSourceUrlWarning), true, locator);
  }
});

test('existing proposals lose only the outdated URL warning when their evidence contains an address', async () => {
  const otherWarning = 'Brak dowodu oznaczonego `pattern`.';
  const originals = [
    { id: 'embedded', jobId: 'j', senseJson: JSON.stringify(sense('Treccani ([link](https://example.org/viandante))')), validationWarningsJson: JSON.stringify([{ recordIndex: 0, lexicalItem: 'viandante', warnings: [missingSourceUrlWarning, otherWarning] }]) },
    { id: 'missing', jobId: 'j', senseJson: JSON.stringify(sense('Treccani, viandante')), validationWarningsJson: JSON.stringify([{ recordIndex: 1, lexicalItem: 'viandante', warnings: [missingSourceUrlWarning] }]) },
    { id: 'only-url', jobId: 'j', senseJson: JSON.stringify(sense('Słownik https://example.org')), validationWarningsJson: JSON.stringify([{ recordIndex: 2, lexicalItem: 'viandante', warnings: [missingSourceUrlWarning] }]) },
  ];
  const service = new LexicalSensesService({} as never, {} as never, { matchesFor: async () => [[], [], []] } as never, { proposals: async () => originals } as never);
  const out = await service.generationProposals() as Array<{ id: string; validationWarnings: Array<{ warnings: string[] }> }>;
  assert.deepEqual(out[0].validationWarnings[0].warnings, [otherWarning]);
  assert.deepEqual(out[1].validationWarnings[0].warnings, [missingSourceUrlWarning]);
  assert.deepEqual(out[2].validationWarnings, []);
  assert.match(originals[0].validationWarningsJson, /HTTP/); // Stored history is untouched.
});
