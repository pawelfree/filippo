import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test('only a linked retry removes the retry action', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze-generation.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/lexical-generation-jobs.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async () => ({ ok: true, json: async () => [
      { id: 'later1', retryOfId: 'complete', status: 'ready', items: ['brace', 'una fitta leggera', 'tregua'], createdAt: '2026-11-02T22:56:38Z' },
      { id: 'later2', status: 'ready', items: ['ignoto'], createdAt: '2026-11-02T22:56:39Z' },
      { id: 'complete', status: 'failed', items: ['brace', 'una fitta leggera', 'tregua'], errorMessage: 'Błąd', createdAt: '2026-11-02T22:55:18Z' },
      { id: 'partial', status: 'failed', items: ['brace', 'ignoto'], errorMessage: 'Błąd', createdAt: '2026-11-02T22:52:22Z' },
      { id: 'laterfailed', status: 'failed', items: ['brace'], errorMessage: 'Błąd', createdAt: '2026-11-02T23:00:00Z' },
      { id: 'unknown', status: 'failed', items: [], errorMessage: 'Błąd', createdAt: 'invalid' },
    ] });
    if (dom.window.document.getElementById('report-info-dialog')) dom.window.eval(await readFile('dist/browser/report-info.js', 'utf8'));
    dom.window.eval(script); dom.window.document.getElementById('lexical-history')!.dispatchEvent(new dom.window.Event('filippo:report-load')); await tick();
    const rows = [...dom.window.document.querySelectorAll<HTMLTableRowElement>('#lexical-jobs tbody tr')];
    const complete = rows.find((row) => row.cells[0]?.textContent === 'complete' && row.cells[2]?.textContent === 'Przerwane')!;
    assert.equal(complete.querySelector('[data-retry-job]'), null);
    assert.ok(complete.querySelector('[data-report-info]'));
    const partial = rows.find((row) => row.cells[0]?.textContent === 'partial')!;
    assert.match(partial.querySelector('[data-retry-job]')!.textContent!, /^Ponów$/);
    const newerFailure = rows.find((row) => row.cells[0]?.querySelector('a')?.title === 'laterfailed' && row.cells[2]?.textContent === 'Przerwane')!;
    assert.ok(newerFailure.querySelector('[data-retry-job]'));
    const unknown = rows.find((row) => row.cells[0]?.textContent === 'unknown' && row.cells[2]?.textContent === 'Przerwane')!;
    assert.ok(unknown.querySelector('[data-retry-job]'));
  } finally { dom.window.close(); }
});

test('administration filters meaning generation jobs and retries failures', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze-generation.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/lexical-generation-jobs.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    let retried = false, fail = true;
    (dom.window as any).fetch = async (_path: string, options?: RequestInit) => {
      if (options?.method === 'POST') {
        if (fail) return { ok: false, status: 503, json: async () => ({ message: 'Błąd ponawiania.' }) };
        retried = true; return { ok: true, json: async () => ({ id: 'new', status: 'queued' }) };
      }
      return { ok: true, json: async () => [
        ...(retried ? [{ id: 'new', retryOfId: 'old', items: ['casa'], status: 'queued', createdAt: '2026-12-09T12:00:00Z' }] : []),
        { id: 'old', items: ['casa'], status: 'failed', errorMessage: 'Brak połączenia.', createdAt: '2026-12-09T10:00:00Z' },
      ] };
    };
    if (dom.window.document.getElementById('report-info-dialog')) dom.window.eval(await readFile('dist/browser/report-info.js', 'utf8'));
    dom.window.eval(script); dom.window.document.getElementById('lexical-history')!.dispatchEvent(new dom.window.Event('filippo:report-load')); await tick();
    assert.match(dom.window.document.getElementById('lexical-jobs')!.textContent!, /old.*Przerwane.*Pokaż/s);
    const retry = dom.window.document.querySelector<HTMLButtonElement>('#lexical-jobs button[data-retry-job]')!;
    retry.click(); await tick();
    assert.match(dom.window.document.getElementById('lexical-job-error')!.textContent!, /Błąd ponawiania/);
    fail = false; retry.click(); await tick();
    assert.equal(retried, true);
    assert.match(dom.window.document.getElementById('lexical-jobs')!.textContent!, /W kolejce/);
    const selected = dom.window.document.querySelector('#lexical-job-tabs [aria-selected="true"]')!;
    assert.match(selected.textContent!, /W kolejce/);
  } finally { dom.window.close(); }
});

test('proposals show current generation status without replacing edited proposals on refresh', async () => {
  const html = await readFile(join(process.cwd(), 'public/generation-proposals.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/generation-proposals.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/generation-proposals.html', runScripts: 'outside-only' });
  try {
    let jobReads = 0, proposalReads = 0;
    (dom.window as any).fetch = async (path: string) => {
      if (path.endsWith('/generation-jobs')) { jobReads++; return { ok: true, status: 200, json: async () => [{ status: 'running' }] }; }
      proposalReads++; return { ok: true, status: 200, json: async () => [{ id: 'p', lexical_item_it: 'casa', part_of_speech: 'noun', definition_it: 'abitazione', definition_pl: 'dom', examples: [], matches: [] }] };
    };
    if (dom.window.document.getElementById('report-info-dialog')) dom.window.eval(await readFile('dist/browser/report-info.js', 'utf8'));
    dom.window.eval(script); await tick();
    assert.equal(dom.window.document.getElementById('jobs'), null);
    assert.match(dom.window.document.getElementById('job-notice-text')!.textContent!, /Trwa lub oczekuje/);
    const input = dom.window.document.querySelector<HTMLTextAreaElement>('#proposals textarea')!;
    input.value = 'moja poprawka';
    (dom.window.document.getElementById('job-notice-refresh') as HTMLButtonElement).click(); await tick();
    assert.equal(jobReads, 2);
    assert.equal(proposalReads, 1);
    assert.equal(input.value, 'moja poprawka');
  } finally { dom.window.close(); }
});

test('a job-status error does not prevent reviewing proposals', async () => {
  const html = await readFile(join(process.cwd(), 'public/generation-proposals.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/generation-proposals.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/generation-proposals.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async (path: string) => path.endsWith('/generation-jobs')
      ? { ok: false, status: 503, json: async () => ({ message: 'Błąd' }) }
      : { ok: true, status: 200, json: async () => [{ id: 'p', lexical_item_it: 'casa', part_of_speech: 'noun', definition_it: 'abitazione', definition_pl: 'dom', examples: [], matches: [] }] };
    if (dom.window.document.getElementById('report-info-dialog')) dom.window.eval(await readFile('dist/browser/report-info.js', 'utf8'));
    dom.window.eval(script); await tick();
    assert.equal(dom.window.document.getElementById('job-notice')!.hidden, false);
    assert.match(dom.window.document.getElementById('job-notice-text')!.textContent!, /Nie udało się sprawdzić/);
    assert.match(dom.window.document.getElementById('proposals')!.textContent!, /casa/);
  } finally { dom.window.close(); }
});

test('only the latest failed retry of a batch can be retried, regardless of identical independent batches', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze-generation.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/lexical-generation-jobs.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async () => ({ ok: true, json: async () => [
      { id: 'latest', retryOfId: 'original', status: 'running', items: ['casa'], createdAt: '2026-12-10T10:01:00Z' },
      { id: 'original', retryOfId: null, status: 'failed', items: ['casa'], errorMessage: 'Błąd', createdAt: '2026-12-10T10:00:00Z' },
      { id: 'independent', retryOfId: null, status: 'failed', items: ['casa'], errorMessage: 'Inny błąd', createdAt: '2026-12-10T09:00:00Z' },
    ] });
    if (dom.window.document.getElementById('report-info-dialog')) dom.window.eval(await readFile('dist/browser/report-info.js', 'utf8'));
    dom.window.eval(script); dom.window.document.getElementById('lexical-history')!.dispatchEvent(new dom.window.Event('filippo:report-load')); await tick();
    const rows = [...dom.window.document.querySelectorAll<HTMLTableRowElement>('#lexical-jobs tbody tr')];
    const original = rows.find((row) => row.querySelector('a')?.title === 'original')!;
    const independent = rows.find((row) => row.querySelector('a')?.title === 'independent')!;
    assert.equal(original.querySelector('[data-retry-job]'), null);
    assert.ok(independent.querySelector('[data-retry-job]'));
  } finally { dom.window.close(); }
});

test('after a retry fails, only that latest attempt offers a retry', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze-generation.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/lexical-generation-jobs.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async () => ({ ok: true, json: async () => [
      { id: 'later', retryOfId: 'old', status: 'failed', items: ['casa'], errorMessage: 'nowszy', createdAt: '2026-12-10T10:01:00Z' },
      { id: 'old', retryOfId: null, status: 'failed', items: ['casa'], errorMessage: 'starszy', createdAt: '2026-12-10T10:00:00Z' },
    ] });
    if (dom.window.document.getElementById('report-info-dialog')) dom.window.eval(await readFile('dist/browser/report-info.js', 'utf8'));
    dom.window.eval(script); dom.window.document.getElementById('lexical-history')!.dispatchEvent(new dom.window.Event('filippo:report-load')); await tick();
    const rows = [...dom.window.document.querySelectorAll<HTMLTableRowElement>('#lexical-jobs tbody tr')];
    assert.ok(rows.find((row) => row.querySelector('a')?.title === 'later')!.querySelector('[data-retry-job]'));
    assert.equal(rows.find((row) => row.querySelector('a')?.title === 'old')!.querySelector('[data-retry-job]'), null);
  } finally { dom.window.close(); }
});

test('shows all recent job IDs and opens the selected words without losing them on refresh', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze-generation.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/lexical-generation-jobs.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    let periodic: () => void = () => {}; let changed = false;
    Object.defineProperty(window.document, 'hidden', { value: false, configurable: true });
    (window as any).setInterval = (callback: () => void) => { periodic = callback; return 1; };
    const dialog = window.document.getElementById('lexical-job-dialog') as HTMLDialogElement;
    (dialog as any).showModal = () => dialog.setAttribute('open', '');
    (dialog as any).close = () => { dialog.removeAttribute('open'); dialog.dispatchEvent(new window.Event('close')); };
    (window as any).fetch = async (path: string) => ({ ok: true, json: async () => path.includes('/meaning/identifier-24') ? { items: ['słowo-24', 'drugie'] } : Array.from({ length: 25 }, (_, i) => ({
      id: `identifier-${String(i).padStart(2, '0')}`, items: [`słowo-${i}`, 'drugie'],
      createdAt: new Date(Date.UTC(2026, 11, 12, 0, i)).toISOString(), status: i === 24 && changed ? 'ready' : 'running',
    })) });
    window.eval(script); window.document.getElementById('lexical-history')!.dispatchEvent(new window.Event('filippo:report-load')); await tick();
    const rows = [...window.document.querySelectorAll<HTMLTableRowElement>('#lexical-jobs tbody tr')];
    assert.equal(rows.length, 25);
    assert.equal(window.document.querySelector('#lexical-jobs th')!.textContent, 'Identyfikator zadania');
    assert.equal(window.document.querySelector('#lexical-job-tabs button')!.textContent, 'Wszystkie (25)');
    const link = rows[0].querySelector<HTMLAnchorElement>('a')!;
    assert.equal(link.textContent, 'identifier...');
    assert.equal(link.title, 'identifier-24');
    assert.equal(rows[24].querySelector('a')!.title, 'identifier-00');
    link.click(); await tick();
    assert.equal(dialog.hasAttribute('open'), true);
    assert.deepEqual([...dialog.querySelectorAll('li')].map((li) => li.textContent), ['słowo-24', 'drugie']);
    changed = true; window.document.getElementById('lexical-history')!.dispatchEvent(new window.Event('filippo:report-load')); await tick();
    assert.equal(dialog.hasAttribute('open'), true);
    assert.deepEqual([...dialog.querySelectorAll('li')].map((li) => li.textContent), ['słowo-24', 'drugie']);
    (dialog as any).close();
    assert.equal((window.document.activeElement as HTMLElement).dataset.jobDetails, 'identifier-24');
    const done = [...window.document.querySelectorAll<HTMLButtonElement>('#lexical-job-tabs button')].find((button) => button.textContent!.startsWith('Gotowe'))!;
    done.click();
    assert.equal(window.document.querySelectorAll('#lexical-jobs tbody tr').length, 1);
  } finally { dom.window.close(); }
});
