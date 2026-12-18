import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';

test('administration requires confirmation and sends each reset to its own endpoint', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze-generation.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/administration.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    let confirmed = false;
    const calls: string[] = [];
    dom.window.confirm = () => confirmed;
    (dom.window as any).fetch = async (path: string, options?: RequestInit) => { calls.push(`${options?.method} ${path}`); return { ok: true, json: async () => ({}) }; };
    dom.window.eval(script);
    const progress = dom.window.document.getElementById('admin-reset-study') as HTMLButtonElement;
    const usage = dom.window.document.getElementById('admin-reset-cloze-usage') as HTMLButtonElement;
    progress.click(); usage.click();
    assert.deepEqual(calls, []);
    confirmed = true; usage.click(); await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(calls, ['POST /api/cloze/exercise-usage/reset']);
    assert.match(dom.window.document.getElementById('admin-status')!.textContent!, /Oceny i odpowiedzi pozostały/);
    dom.window.localStorage.setItem('filippo.study.started', 'true');
    progress.click(); await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(calls, ['POST /api/cloze/exercise-usage/reset', 'POST /api/study/reset']);
    assert.equal(dom.window.localStorage.getItem('filippo.study.started'), null);
    assert.match(dom.window.document.getElementById('admin-status')!.textContent!, /Postęp nauki został wyczyszczony/);
  } finally { dom.window.close(); }
});

test('administration preserves an old pending review until a successful retry', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze-generation.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/administration.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    const saved = JSON.stringify({ eventId: 'old-event', rating: 3 });
    dom.window.localStorage.setItem('filippo.study.pendingAttempt', saved);
    let fail = true;
    (dom.window as any).fetch = async () => ({ ok: !fail, status: 503, json: async () => fail ? { message: 'Błąd zapisu' } : {} });
    dom.window.eval(script);
    assert.equal((dom.window.document.getElementById('admin-reset-cloze-usage') as HTMLButtonElement).disabled, true);
    const retry = dom.window.document.getElementById('admin-retry-study') as HTMLButtonElement;
    assert.equal(retry.hidden, false);
    retry.click(); await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(dom.window.localStorage.getItem('filippo.study.pendingAttempt'), saved);
    assert.match(dom.window.document.getElementById('admin-error')!.textContent!, /Błąd zapisu/);
    fail = false; retry.click(); await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(dom.window.localStorage.getItem('filippo.study.pendingAttempt'), null);
    assert.equal(retry.hidden, true);
  } finally { dom.window.close(); }
});

test('administration submenu separates settings and reports and preserves old section links', async () => {
  const html = await readFile('public/cloze-generation.html', 'utf8');
  const script = await readFile('dist/browser/administration-view.js', 'utf8');
  for (const [url, expected] of [['?view=settings', 'settings'], ['?view=reports', 'reports'], ['#verification-heading', 'settings'], ['#photo-history', 'reports']] as const) {
    const dom = new JSDOM(html, { url: `http://localhost/cloze-generation.html${url}`, runScripts: 'outside-only', pretendToBeVisual: true });
    try {
      dom.window.eval(script);
      for (const section of dom.window.document.querySelectorAll<HTMLElement>('[data-admin-view]')) assert.equal(section.hidden, section.dataset.adminView !== expected);
      assert.equal(dom.window.document.querySelector('.page-nav [aria-current="page"]')?.textContent, expected === 'settings' ? 'Ustawienia' : 'Raporty');
    } finally { dom.window.close(); }
  }
});
