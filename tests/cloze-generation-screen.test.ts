import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

test('manual generation sends a scan request and reports acceptance and failure', async () => {
  const dom = new JSDOM(await readFile('public/cloze-generation.html', 'utf8'), { url: 'http://localhost/', runScripts: 'outside-only' });
  try {
    const win = dom.window as any; let fail = false; const calls: string[] = [];
    win.fetch = async (path: string, options?: RequestInit) => { calls.push(`${options?.method || 'GET'} ${path}`); return { ok: !fail, json: async () => [] }; };
    win.eval(await readFile('dist/browser/cloze-generation.js', 'utf8'));
    const button = win.document.getElementById('cloze-start-generation'); button.click(); await tick();
    assert.ok(calls.includes('POST /api/cloze/generation-jobs/scan'));
    assert.match(win.document.getElementById('cloze-start-status').textContent, /Zlecono/);
    fail = true; button.click(); await tick();
    assert.match(win.document.getElementById('cloze-start-status').textContent, /Nie udało/);
    assert.equal(button.disabled, false);
  } finally { dom.window.close(); }
});

test('exercise list fetches details only when opened and keeps filters and focus', async () => {
  const dom = new JSDOM(await readFile('public/cloze-generation.html', 'utf8'), { url: 'http://localhost/', runScripts: 'outside-only' });
  try {
    const win = dom.window as any; const calls: string[] = [];
    for (const id of ['cloze-job-dialog', 'report-info-dialog']) {
      const dialog = win.document.getElementById(id); dialog.showModal = () => { dialog.open = true; }; dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new win.Event('close')); };
    }
    win.fetch = async (path: string) => {
      calls.push(path);
      return { ok: true, json: async () => path.endsWith('exercise-jobs')
        ? [{ id: 'one', source: 'batch', status: 'partial', createdAt: '2026-12-23' }, { id: 'two', source: 'exercise', status: 'running', createdAt: '2026-12-23' }]
        : { items: ['casa — dom'], generation: { processed: 1, total: 1 }, failures: { 's:1': 'Błąd połączenia.' }, failureLabels: { s: 'casa' } } };
    };
    win.eval(await readFile('dist/browser/report-info.js', 'utf8')); win.eval(await readFile('dist/browser/cloze-generation.js', 'utf8'));
    win.document.getElementById('cloze-history').dispatchEvent(new win.Event('filippo:report-load')); await tick();
    assert.equal(calls.length, 1);
    const detail = win.document.querySelector('[data-cloze-job-details="one"]'); detail.focus(); detail.click(); await tick();
    assert.match(win.document.getElementById('cloze-job-dialog-items').textContent, /casa — dom/);
    assert.match(calls[1], /\/batch\/one$/);
    win.document.getElementById('cloze-job-dialog').close(); assert.equal(win.document.activeElement, detail);
    const info = win.document.querySelector('[data-report-info="exercise:one"]'); info.focus(); info.click(); await tick();
    assert.match(win.document.getElementById('report-info-message').textContent, /Nie powiodło się 1 ćwiczenie: casa/);
    win.document.getElementById('report-info-dialog').close(); assert.equal(win.document.activeElement, info);
    [...win.document.querySelectorAll('#cloze-job-tabs button')].find((button: any) => button.textContent.startsWith('Zakończone z błędami')).click();
    assert.equal(win.document.querySelectorAll('#cloze-jobs tbody tr').length, 1);
  } finally { dom.window.close(); }
});

test('manual refresh requested during a read starts another read', async () => {
  const dom = new JSDOM(await readFile('public/cloze-generation.html', 'utf8'), { url: 'http://localhost/', runScripts: 'outside-only' });
  try {
    const win = dom.window as any; let release!: () => void; let reads = 0;
    const first = new Promise<void>(resolve => { release = resolve; });
    win.fetch = async () => { reads++; if (reads === 1) await first; return { ok: true, json: async () => [] }; };
    win.eval(await readFile('dist/browser/cloze-generation.js', 'utf8'));
    win.document.getElementById('cloze-history').dispatchEvent(new win.Event('filippo:report-load'));
    const refresh = win.document.getElementById('cloze-history-refresh'); refresh.click();
    release(); await tick();
    assert.equal(reads, 2); assert.equal(refresh.disabled, false);
  } finally { dom.window.close(); }
});

test('partial batch details distinguish failed slots from meanings with no exercise', async () => {
  const dom = new JSDOM(await readFile('public/cloze-generation.html', 'utf8'), { url: 'http://localhost/', runScripts: 'outside-only' });
  try {
    const win = dom.window as any;
    const dialog = win.document.getElementById('report-info-dialog'); dialog.showModal = () => { dialog.open = true; };
    win.fetch = async (path: string) => ({ ok: true, json: async () => path.endsWith('exercise-jobs')
      ? [{ id: 'one', source: 'batch', status: 'partial', createdAt: '2026-12-23' }]
      : { generation: { processed: 1, total: 1 }, failures: { 's:1': 'Brak kandydata.', s: 'Brak poprawnego ćwiczenia.' }, failureLabels: { s: 'casa' } } });
    win.eval(await readFile('dist/browser/report-info.js', 'utf8')); win.eval(await readFile('dist/browser/cloze-generation.js', 'utf8'));
    win.document.getElementById('cloze-history').dispatchEvent(new win.Event('filippo:report-load')); await tick();
    win.document.querySelector('[data-report-info="exercise:one"]').click(); await tick();
    assert.match(win.document.getElementById('report-info-message').textContent, /Ćwiczenia dostępne dla 0 z 1 znaczeń/);
    assert.match(win.document.getElementById('report-info-message').textContent, /nie zapisano poprawnego ćwiczenia dla: casa/);
  } finally { dom.window.close(); }
});
