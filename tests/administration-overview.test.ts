import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const json = (body: unknown) => ({ ok: true, headers: { get: () => 'application/json' }, json: async () => body });

async function setup(fetcher: (path: string) => Promise<any>, url = 'http://localhost/cloze-generation.html?view=reports') {
  const dom = new JSDOM(await readFile('public/cloze-generation.html', 'utf8'), { url, runScripts: 'outside-only', pretendToBeVisual: true });
  (dom.window as any).fetch = fetcher;
  for (const script of ['administration-view', 'report-info', 'administration-overview', 'cloze-generation', 'exercise-verifications', 'lexical-generation-jobs', 'photo-jobs']) dom.window.eval(await readFile(`dist/browser/${script}.js`, 'utf8'));
  for (let i = 0; i < 4; i++) await tick();
  return dom;
}

test('summary loads once without loading closed histories or the verification inventory', async () => {
  const calls: string[] = [];
  const dom = await setup(async path => {
    calls.push(path);
    if (path === '/api/administration/report-overview') return json({ meanings: { active: 1, errors: 1 }, exercises: { active: 0, errors: 0 }, photos: null, verification: { active: 0, errors: 0 } });
    throw new Error(path);
  });
  try {
    assert.deepEqual(calls, ['/api/administration/report-overview']);
    assert.equal(dom.window.document.getElementById('admin-overview-meanings')!.textContent, 'W toku: 1. Błędy: 1.');
    assert.equal(dom.window.document.getElementById('admin-overview-photos')!.textContent, 'Nie udało się odczytać stanu.');
    assert.match(dom.window.document.getElementById('admin-overview-updated')!.textContent!, /Ostatni odczyt/);
    assert.ok([...dom.window.document.querySelectorAll<HTMLDetailsElement>('[data-report-panel]')].every(panel => !panel.open));
    (dom.window.document.getElementById('admin-overview-refresh') as HTMLButtonElement).click(); await tick();
    assert.equal(calls.length, 2);
  } finally { dom.window.close(); }
});

test('opening panels loads on demand, closes the previous panel and stops tracking', async () => {
  const calls: string[] = [];
  const dom = await setup(async path => {
    calls.push(path);
    if (path.endsWith('report-overview')) return json({ meanings: { active: 0, errors: 0 }, exercises: { active: 0, errors: 0 }, photos: { active: 0, errors: 0 }, verification: { active: 0, errors: 0 } });
    if (path.endsWith('generation-jobs') || path.endsWith('meaning-jobs')) return json([{ id: 'one', status: 'running', createdAt: '2026-12-23', items: [] }]);
    if (path.endsWith('photo-jobs')) return json([]);
    throw new Error(path);
  });
  try {
    const doc = dom.window.document;
    const meanings = doc.querySelector<HTMLDetailsElement>('[data-report-panel="lexical-history"]')!;
    const photos = doc.querySelector<HTMLDetailsElement>('[data-report-panel="photo-history"]')!;
    meanings.open = true; await tick(); await tick();
    assert.equal(calls.filter(path => path.endsWith('report-overview/meaning-jobs')).length, 1);
    const track = meanings.querySelector<HTMLButtonElement>('[data-track-report]')!;
    track.click(); await tick();
    assert.equal(track.getAttribute('aria-pressed'), 'true');
    photos.open = true; await tick(); await tick();
    assert.equal(meanings.open, false);
    assert.equal(track.getAttribute('aria-pressed'), 'false');
    assert.equal(photos.open, true);
    meanings.open = true; await tick(); await tick();
    assert.equal(photos.open, false);
    assert.equal(track.getAttribute('aria-pressed'), 'false');
    assert.equal(calls.filter(path => path.endsWith('report-overview/meaning-jobs')).length, 3);
  } finally { dom.window.close(); }
});

test('availability loads on opening and exposes failures with manual retry', async () => {
  let available = false;
  const dom = await setup(async path => {
    if (path.endsWith('report-overview')) return json({ meanings: { active: 0, errors: 0 }, exercises: { active: 0, errors: 0 }, photos: { active: 0, errors: 0 }, verification: { active: 0, errors: 0 } });
    if (path === '/api/study/overview') { if (!available) throw new Error('offline'); return json({ blockedCount: 7 }); }
    throw new Error(path);
  });
  try {
    const panel = dom.window.document.querySelector<HTMLDetailsElement>('[data-report-panel="exercise-availability"]')!;
    panel.open = true; await tick(); await tick();
    const node = dom.window.document.getElementById('exercise-availability-status')!;
    assert.match(node.textContent!, /Nie udało/);
    available = true;
    (dom.window.document.getElementById('exercise-availability-refresh') as HTMLButtonElement).click(); await tick();
    assert.match(node.textContent!, /7/);
  } finally { dom.window.close(); }
});
