import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test('both generation components refresh only while visible, retaining filters and focus', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze-generation.html'), 'utf8');
  const lexicalScript = await readFile(join(process.cwd(), 'dist/browser/lexical-generation-jobs.js'), 'utf8');
  const clozeScript = await readFile(join(process.cwd(), 'dist/browser/cloze-generation.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    let hidden = false, lexicalReads = 0, clozeReads = 0, done = false;
    const intervals: Array<() => void> = [];
    Object.defineProperty(window.document, 'hidden', { configurable: true, get: () => hidden });
    (window as any).setInterval = (callback: () => void, delay: number) => { assert.equal(delay, 10_000); intervals.push(callback); return intervals.length; };
    (window as any).fetch = async (path: string) => {
      if (path === '/api/lexical-senses/generation-jobs') {
        lexicalReads++;
        return { ok: true, json: async () => [{ id: 'm1', items: ['casa'], createdAt: '2026-12-10T00:00:00Z', status: done ? 'ready' : 'running' }] };
      }
      if (path === '/api/cloze/generation-jobs') {
        clozeReads++;
        return { ok: true, json: async () => [{ id: 'e1', createdAt: '2026-12-10T00:00:00Z', status: done ? 'ready' : 'running', generation: { processed: done ? 1 : 0, total: 1 } }] };
      }
      throw new Error(`unexpected ${path}`);
    };
    window.eval(await readFile('dist/browser/report-info.js', 'utf8'));
    window.eval(lexicalScript); window.eval(clozeScript); await tick();
    assert.equal(intervals.length, 2);
    for (const id of ['lexical-job-tabs', 'cloze-job-tabs']) {
      const tab = [...window.document.querySelectorAll<HTMLButtonElement>(`#${id} button`)].find((button) => button.textContent!.startsWith('Gotowe'))!;
      tab.click(); tab.focus();
    }
    done = true; intervals.forEach((callback) => callback()); await tick();
    assert.match(window.document.getElementById('lexical-jobs')!.textContent!, /m1/);
    assert.match(window.document.getElementById('cloze-jobs')!.textContent!, /e1/);
    assert.match(window.document.getElementById('lexical-job-tabs')!.querySelector('[aria-selected="true"]')!.textContent!, /Gotowe/);
    assert.match(window.document.getElementById('cloze-job-tabs')!.querySelector('[aria-selected="true"]')!.textContent!, /Gotowe/);
    assert.match(window.document.activeElement!.textContent!, /Gotowe/);
    const before = [lexicalReads, clozeReads]; hidden = true; intervals.forEach((callback) => callback()); await tick();
    assert.deepEqual([lexicalReads, clozeReads], before);
    hidden = false; window.document.dispatchEvent(new window.Event('visibilitychange')); await tick();
    assert.deepEqual([lexicalReads, clozeReads], before.map((count) => count + 1));
  } finally { dom.window.close(); }
});

test('exercise status recovers after a temporary refresh error even if data is unchanged', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze-generation.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/cloze-generation.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    const { window } = dom; let fail = false, periodic: (() => void) | undefined;
    Object.defineProperty(window.document, 'hidden', { configurable: true, value: false });
    (window as any).setInterval = (callback: () => void) => { periodic = callback; return 1; };
    (window as any).fetch = async () => ({ ok: !fail, status: 503, json: async () => [{ id: 'one', status: 'ready', createdAt: '2026-12-10T00:00:00Z', generation: { processed: 1, total: 1 } }] });
    window.eval(await readFile('dist/browser/report-info.js', 'utf8'));
    window.eval(script); await tick();
    fail = true; periodic!(); await tick();
    assert.match(window.document.getElementById('cloze-jobs')!.textContent!, /Nie udało się/);
    fail = false; periodic!(); await tick();
    assert.match(window.document.getElementById('cloze-jobs')!.textContent!, /one/);
  } finally { dom.window.close(); }
});

test('refresh preserves focus on the information button for an updated job', async () => {
  const html = await readFile('public/cloze-generation.html', 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    const win = dom.window as any; let count = 0; let refresh!: () => void;
    win.setInterval = (callback: () => void) => { refresh = callback; return 1; };
    Object.defineProperty(win.document, 'hidden', { value: false });
    win.fetch = async () => ({ ok: true, json: async () => [{ id: 'one', status: 'running', createdAt: '2026-12-18T10:00:00Z', generation: { processed: count++, total: 3 } }] });
    win.eval(await readFile('dist/browser/report-info.js', 'utf8'));
    win.eval(await readFile('dist/browser/cloze-generation.js', 'utf8'));
    await tick();
    win.document.querySelector('[data-report-info="exercise:one"]').focus();
    refresh(); await tick();
    assert.equal(win.document.activeElement?.dataset.reportInfo, 'exercise:one');
  } finally { dom.window.close(); }
});
