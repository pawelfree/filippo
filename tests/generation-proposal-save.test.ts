import { createTestDatabase, cleanupTestDatabase } from './helpers/neon-test-database';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { PrismaClient } from './helpers/neon-test-database';
import { JSDOM } from 'jsdom';
import { LexicalSensesService } from '../src/lexical-senses/lexical-senses.service';
import { PrismaMeaningResultLog } from '../src/meaning-generation/prisma-meaning-result-log';
import { PrismaMeaningJobStore } from '../src/meaning-generation/prisma-meaning-job-store';
import { PrismaMeaningCatalog } from '../src/meaning-catalog/prisma-meaning-catalog';
import { OpenAiMeaningGenerator } from '../src/meaning-generation/openai-meaning-generator';

const proposal = {
  schema_version: '3.0.0', lexical_item_it: 'penna', language: 'it', part_of_speech: 'noun',
  definition_it: 'strumento per scrivere', definition_pl: 'przyrząd do pisania', glosses_pl: ['pióro'],
  usage: { register: 'neutral', patterns_it: [], collocations_it: [], constraints_pl: [] },
  examples: [],
  evidence: { e1: { source_type: 'dictionary', locator: 'https://example.org/penna', supports: ['meaning'] } },
};

test('saves a structurally valid proposal without an example despite evidence warnings', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'filippo-proposal-save-'));
  const oldUrl = process.env.DATABASE_URL;
  await createTestDatabase();
  let prisma: PrismaClient | undefined;
  try {
    prisma = new PrismaClient();
    const job = await prisma.lexicalSenseGenerationJob.create({ data: { status: 'ready', itemsJson: '["penna"]' } });
    const pending = await prisma.lexicalSenseGenerationProposal.create({ data: {
      jobId: job.id, senseJson: JSON.stringify(proposal), validationWarningsJson: JSON.stringify([{ recordIndex: 0, lexicalItem: 'penna', warnings: ['Brak dowodu oznaczonego `part_of_speech`.'] }]),
    } });
    const result = await new LexicalSensesService(prisma as never, new OpenAiMeaningGenerator(new PrismaMeaningCatalog(prisma as never), new PrismaMeaningResultLog(prisma as never)), new PrismaMeaningCatalog(prisma as never), new PrismaMeaningJobStore(prisma as never)).saveGenerationProposal(pending.id, { definition_pl: proposal.definition_pl, confirmedDistinct: false });
    assert.equal(result.status, 'saved');
    assert.equal(await prisma.lexicalSenseGenerationProposal.count(), 0);
    assert.deepEqual(JSON.parse((await prisma.lexicalSense.findFirst())!.detailsJson!).examples, []);
    const invalid = await prisma.lexicalSenseGenerationProposal.create({ data: { jobId: job.id, senseJson: JSON.stringify({ ...proposal, lexical_item_it: 'matita', glosses_pl: [] }) } });
    await assert.rejects(() => new LexicalSensesService(prisma as never, new OpenAiMeaningGenerator(new PrismaMeaningCatalog(prisma as never), new PrismaMeaningResultLog(prisma as never)), new PrismaMeaningCatalog(prisma as never), new PrismaMeaningJobStore(prisma as never)).saveGenerationProposal(invalid.id, { definition_pl: proposal.definition_pl }), /glosses_pl/);
  } finally {
    await prisma?.$disconnect(); await cleanupTestDatabase();
    if (oldUrl === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = oldUrl;
    await rm(directory, { recursive: true, force: true });
  }
});

test('proposal card shows evidence warnings and an inline save failure', async () => {
  const html = await readFile(join(process.cwd(), 'public/generation-proposals.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/generation-proposals.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/generation-proposals.html', runScripts: 'outside-only' });
  try {
    const window = dom.window;
    (window as any).fetch = async (path: string, options?: RequestInit) => {
      if (options?.method === 'POST') return { ok: false, status: 400, json: async () => ({ message: 'Nie można zapisać propozycji.' }) };
      return { ok: true, status: 200, json: async () => path.endsWith('/generation-jobs') ? [] : [{ ...proposal, id: 'pending-1', validationWarnings: [{ warnings: ['Brak dowodu oznaczonego `part_of_speech`.'] }], matches: [] }] };
    };
    window.eval(script);
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
    await settle();
    const card = window.document.querySelector('#proposals .sense-card')!;
    assert.match(card.textContent!, /Brak dowodu oznaczonego/);
    (card.querySelector('[aria-label="Zapisz znaczenie"]') as HTMLButtonElement).click();
    await settle();
    assert.match(card.querySelector('[role="alert"]')?.textContent || '', /Nie można zapisać propozycji/);
  } finally { dom.window.close(); }
});

test('similarity confirmation appears alongside the card actions and saves only when confirmed', async () => {
  const html = await readFile(join(process.cwd(), 'public/generation-proposals.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/generation-proposals.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/generation-proposals.html', runScripts: 'outside-only' });
  try {
    const window = dom.window;
    const requests: Array<{ confirmedDistinct: boolean }> = [];
    (window as any).fetch = async (path: string, options?: RequestInit) => {
      if (options?.method === 'POST') {
        const body = JSON.parse(String(options.body)); requests.push(body);
        return { ok: true, status: 200, json: async () => body.confirmedDistinct ? { status: 'saved' } : { status: 'review_required', existing: [{ part_of_speech: 'noun', definition_it: 'altro', definition_pl: 'inne' }] } };
      }
      return { ok: true, status: 200, json: async () => path.endsWith('/generation-jobs') || requests.length > 1 ? [] : [{ ...proposal, id: 'one' }] };
    };
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
    window.eval(script); await settle();
    const card = window.document.querySelector('#proposals .sense-card')!;
    const buttons = [...card.querySelectorAll<HTMLButtonElement>('.stored-icon-actions button')];
    assert.equal(buttons[2].hidden, true);
    buttons[0].click(); await settle();
    assert.equal(buttons[2].textContent, 'Zapisz mimo podobieństwa');
    assert.equal(buttons[2].hidden, false);
    assert.doesNotMatch(card.textContent!, /Pozostaw bez zmian/);
    assert.match(card.querySelector('[role="alert"]')!.textContent!, /Podobne znaczenie w bazie/);
    buttons[2].click(); await settle();
    assert.deepEqual(requests.map((request) => request.confirmedDistinct), [false, true]);
  } finally { dom.window.close(); }
});

test('proposal cards show their own equivalents and all examples without changing editable definitions', async () => {
  const html = await readFile(join(process.cwd(), 'public/generation-proposals.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/generation-proposals.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/generation-proposals.html', runScripts: 'outside-only' });
  try {
    const window = dom.window;
    (window as any).fetch = async (path: string) => ({ ok: true, status: 200, json: async () => path.endsWith('/generation-jobs') ? [] : [
      { ...proposal, id: 'one', lexical_item_it: 'viandante', definition_pl: 'Osoba wędrująca', glosses_pl: ['wędrowiec', 'piechur'], examples: [
        { sentence_it: 'Un viandante chiese indicazioni.', translation_pl: 'Wędrowiec zapytał o drogę.' },
        { sentence_it: 'Il viandante cammina.', translation_pl: 'Wędrowiec idzie.' },
      ], matches: [] },
      { ...proposal, id: 'two', lexical_item_it: 'casa', glosses_pl: [], examples: [{ sentence_it: 'Solo italiano.' }, { translation_pl: 'Tylko po polsku.' }, {}], matches: [] },
    ] });
    window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
    const cards = [...window.document.querySelectorAll<HTMLElement>('#proposals .sense-card')];
    assert.equal(cards.length, 2);
    assert.match(cards[0].textContent!, /Polskie odpowiedniki: wędrowiec, piechur/);
    assert.deepEqual([...cards[0].querySelectorAll('li')].map((item) => item.textContent), ['Un viandante chiese indicazioni. — Wędrowiec zapytał o drogę.', 'Il viandante cammina. — Wędrowiec idzie.']);
    assert.equal(cards[0].querySelector('span[lang="it"]')?.textContent, 'Un viandante chiese indicazioni.');
    assert.equal(cards[0].querySelector('textarea')?.value, 'Osoba wędrująca');
    assert.doesNotMatch(cards[1].textContent!, /wędrowiec|Polskie odpowiedniki/);
    assert.deepEqual([...cards[1].querySelectorAll('li')].map((item) => item.textContent), ['Solo italiano.', 'Tylko po polsku.']);
  } finally { dom.window.close(); }
});
