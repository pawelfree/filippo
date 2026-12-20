import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
async function setup(fetcher: (path: string, init?: RequestInit) => Promise<any>) {
  const dom = new JSDOM(await readFile('public/cloze-generation.html', 'utf8'), { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  (dom.window as any).fetch = fetcher;
  for (const script of ['report-info', 'administration-overview', 'cloze-generation', 'exercise-verifications', 'lexical-generation-jobs', 'photo-jobs']) dom.window.eval(await readFile(`dist/browser/${script}.js`, 'utf8'));
  for (let i = 0; i < 6; i++) await tick();
  return dom;
}
const json = (body: unknown) => ({ ok: true, headers: { get: () => 'application/json' }, json: async () => body });
const inventory = { total: 0, accepted: 0, ids: [], repaired: [], invalid: [], findings: [] };
const when = '2026-12-17T10:00:00Z';

test('overview combines existing data by task type without extra requests', async () => {
  const calls: string[] = [];
  const dom = await setup(async path => {
    calls.push(path);
    if (path === '/api/study/overview') return json({ blockedCount: 6 });
    if (path === '/api/cloze/generation-jobs') return json([{ status: 'waiting', createdAt: when }, { status: 'partial', createdAt: when }]);
    if (path === '/api/lexical-senses/generation-jobs') return json([{ id: 'm1', status: 'running', createdAt: when }, { id: 'm2', status: 'failed', createdAt: when }]);
    if (path === '/api/lexical-senses/photo-jobs') return json([{ id: 'p1', fileName: 'a', status: 'queued', createdAt: when }, { id: 'p2', fileName: 'b', status: 'ready', createdAt: when }]);
    if (path.endsWith('/exercise-quality/job')) return json({ status: 'running' });
    if (path.endsWith('/exercise-quality')) return json(inventory);
    throw new Error(`unexpected ${path}`);
  });
  try {
    const text = (name: string) => dom.window.document.getElementById(`admin-overview-${name}`)!.textContent;
    assert.equal(text('meanings'), 'W toku: 1. Błędy: 1.');
    assert.equal(text('exercises'), 'W toku: 1. Błędy: 1.');
    assert.equal(text('photos'), 'W toku: 1. Błędy: 0.');
    assert.equal(text('verification'), 'W toku: 1. Błędy: 0.');
    assert.equal(calls.length, 6);
    assert.match(dom.window.document.getElementById('exercise-availability-status')!.textContent!, /6/);
    const links = [...dom.window.document.querySelectorAll('.admin-overview-card a')].map(a => a.getAttribute('href'));
    assert.deepEqual(links, ['#lexical-history', '#cloze-history', '#photo-history', '/cloze-generation.html?view=settings#verification-heading']);
    for (const id of ['verify-exercise-coverage', 'verify-exercise-quality', 'admin-reset-study', 'admin-reset-cloze-usage', 'lexical-job-refresh', 'cloze-history-refresh', 'photo-job-refresh']) assert.ok(dom.window.document.getElementById(id), id);
  } finally { dom.window.close(); }
});

test('overview reports unavailable data and recovers after refresh', async () => {
  let photosAvailable = false;
  const dom = await setup(async path => {
    if (path === '/api/lexical-senses/photo-jobs') {
      if (!photosAvailable) throw new Error('offline');
      return json([{ id: 'p1', fileName: 'a', status: 'failed', createdAt: when }]);
    }
    if (path === '/api/cloze/generation-jobs' || path === '/api/lexical-senses/generation-jobs') return json([]);
    if (path.endsWith('/exercise-quality/job')) return json({ status: 'idle' });
    if (path.endsWith('/exercise-quality')) return json(inventory);
    throw new Error(`unexpected ${path}`);
  });
  try {
    const node = dom.window.document.getElementById('admin-overview-photos')!;
    assert.equal(node.textContent, 'Nie udało się odczytać stanu.');
    photosAvailable = true;
    (dom.window.document.getElementById('photo-job-refresh') as HTMLButtonElement).click();
    for (let i = 0; i < 4; i++) await tick();
    assert.equal(node.textContent, 'W toku: 0. Błędy: 1.');
  } finally { dom.window.close(); }
});

test('exercise availability reports read failures and refreshes the count', async () => {
  let available = false;
  const dom = await setup(async path => {
    if (path === '/api/study/overview') { if (!available) throw new Error('offline'); return json({ blockedCount: 7 }); }
    if (path === '/api/cloze/generation-jobs' || path === '/api/lexical-senses/generation-jobs' || path === '/api/lexical-senses/photo-jobs') return json([]);
    if (path.endsWith('/exercise-quality/job')) return json({ status: 'idle' });
    if (path.endsWith('/exercise-quality')) return json(inventory);
    throw new Error(`unexpected ${path}`);
  });
  try {
    const node = dom.window.document.getElementById('exercise-availability-status')!;
    assert.match(node.textContent!, /Nie udało/);
    available = true;
    (dom.window.document.getElementById('exercise-availability-refresh') as HTMLButtonElement).click();
    await tick();
    assert.match(node.textContent!, /7/);
  } finally { dom.window.close(); }
});
