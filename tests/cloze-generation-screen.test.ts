import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { JSDOM } from "jsdom";

test('administration shows generation history, details and status filters', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze-generation.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/cloze-generation.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async () => ({ ok: true, json: async () => [
      { id: 's1', createdAt: '2026-11-03T10:00:00.000Z', status: 'running', generation: { processed: 2, total: 5 }, failures: {} },
      { id: 's2', createdAt: '2026-11-03T09:00:00.000Z', status: 'failed', generation: { processed: 1, total: 5 }, failures: { 'sense:1:1': 'Błąd połączenia.' }, failureLabels: { sense: 'pagnotta — utrzymanie' } },
    ] });
    if (dom.window.document.getElementById('report-info-dialog')) dom.window.eval(await readFile('dist/browser/report-info.js', 'utf8'));
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const info = dom.window.document.getElementById('report-info-dialog') as HTMLDialogElement; info.showModal = () => { info.open = true; };
    (dom.window.document.querySelector('[data-report-info="exercise:s1"]') as HTMLButtonElement).click();
    assert.match(dom.window.document.getElementById('report-info-message')!.textContent!, /2 z 5 znaczeń wymagających ćwiczeń/);
    (dom.window.document.querySelector('[data-report-info="exercise:s2"]') as HTMLButtonElement).click();
    assert.match(dom.window.document.getElementById('report-info-message')!.textContent!, /pagnotta — utrzymanie/);
    const queued = [...dom.window.document.querySelectorAll<HTMLButtonElement>('#cloze-job-tabs button')].find((button) => button.textContent?.startsWith('W kolejce'))!;
    queued.click();
    assert.match(dom.window.document.getElementById('cloze-jobs')!.textContent!, /Brak zleceń w tym stanie/);
  } finally { dom.window.close(); }
});

test('history never substitutes session size for a missing generation total', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze-generation.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/cloze-generation.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview'
      ? { dueCount: 0, newCount: 0 }
      : [{ id: 'older', createdAt: '2026-11-03T10:00:00.000Z', status: 'failed', requestedCount: 10, generation: { processed: 2 }, failures: {} }] });
    if (dom.window.document.getElementById('report-info-dialog')) dom.window.eval(await readFile('dist/browser/report-info.js', 'utf8'));
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const info = dom.window.document.getElementById('report-info-dialog') as HTMLDialogElement; info.showModal = () => { info.open = true; };
    (dom.window.document.querySelector('[data-report-info="exercise:older"]') as HTMLButtonElement).click();
    assert.match(dom.window.document.getElementById('report-info-message')!.textContent!, /Brak zapisanego postępu/);
    assert.doesNotMatch(dom.window.document.getElementById('report-info-message')!.textContent!, /2 z 10/);
  } finally { dom.window.close(); }
});

test('completed batch distinguishes failed exercise slots from meanings without any exercise', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze-generation.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/cloze-generation.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async () => ({ ok: true, json: async () => [
      { id: 'one', createdAt: '2026-12-10T10:00:00Z', status: 'partial', generation: { processed: 10, total: 10 }, failures: { 'imp:4': 'Nieprawidłowy cel.' }, failureLabels: { imp: 'implicare' } },
      { id: 'two', createdAt: '2026-12-10T09:00:00Z', status: 'partial', generation: { processed: 1, total: 1 }, failures: { 'other:1': 'Brak kandydata.', other: 'Brak poprawnego ćwiczenia.' }, failureLabels: { other: 'altro' } },
      { id: 'failed', createdAt: '2026-12-10T08:00:00Z', status: 'failed', generation: { processed: 0, total: 1 }, failures: { sense: 'Błąd połączenia.' }, failureLabels: { sense: 'casa' } },
    ] });
    if (dom.window.document.getElementById('report-info-dialog')) dom.window.eval(await readFile('dist/browser/report-info.js', 'utf8'));
    dom.window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
    const rows = [...dom.window.document.querySelectorAll('#cloze-jobs tbody tr')];
    assert.match(rows[0].textContent!, /Zakończone z błędami/);
    const info = dom.window.document.getElementById('report-info-dialog') as HTMLDialogElement; info.showModal = () => { info.open = true; };
    (rows[0].querySelector('[data-report-info]') as HTMLButtonElement).click();
    let message = dom.window.document.getElementById('report-info-message')!.textContent!;
    assert.match(message, /Ćwiczenia dostępne dla 10 z 10 znaczeń/);
    assert.match(message, /Nie powiodło się 1 ćwiczenie: implicare/);
    assert.doesNotMatch(message, /nie zapisano poprawnego ćwiczenia/);
    (rows[1].querySelector('[data-report-info]') as HTMLButtonElement).click(); message = dom.window.document.getElementById('report-info-message')!.textContent!;
    assert.match(message, /nie zapisano poprawnego ćwiczenia dla: altro/);
    assert.match(message, /Ćwiczenia dostępne dla 0 z 1 znaczeń/);
    (rows[2].querySelector('[data-report-info]') as HTMLButtonElement).click();
    assert.match(dom.window.document.getElementById('report-info-message')!.textContent!, /Błąd połączenia/);
    [...dom.window.document.querySelectorAll<HTMLButtonElement>('#cloze-job-tabs button')].find((button) => button.textContent?.startsWith('Zakończone z błędami'))!.click();
    assert.equal(dom.window.document.querySelectorAll('#cloze-jobs tbody tr').length, 2);
  } finally { dom.window.close(); }
});

test('refresh requested during a history read starts another read', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze-generation.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/cloze-generation.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    let release!: () => void;
    const first = new Promise<void>((resolve) => { release = resolve; });
    let reads = 0;
    (dom.window as any).fetch = async (path: string) => {
      if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 0, newCount: 0 }) };
      reads += 1;
      if (reads === 1) await first;
      return { ok: true, json: async () => [] };
    };
    if (dom.window.document.getElementById('report-info-dialog')) dom.window.eval(await readFile('dist/browser/report-info.js', 'utf8'));
    dom.window.eval(script);
    const refresh = dom.window.document.getElementById('cloze-history-refresh') as HTMLButtonElement;
    refresh.click();
    assert.equal(refresh.textContent, 'Odświeżanie…');
    release();
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(reads, 2);
    assert.equal(refresh.disabled, false);
    assert.equal(refresh.textContent, 'Odśwież stan');
  } finally { dom.window.close(); }
});


test('job details and information open in separate dialogs and restore focus', async () => {
  const html = await readFile('public/cloze-generation.html', 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    const win = dom.window as any;
    for (const id of ['cloze-job-dialog', 'report-info-dialog']) {
      const dialog = win.document.getElementById(id);
      dialog.showModal = () => { dialog.open = true; };
      dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new win.Event('close')); };
    }
    win.fetch = async () => ({ ok: true, json: async () => [{ id: 'one', items: ['casa — dom'], status: 'failed', createdAt: '2026-12-18T10:00:00Z', generation: { processed: 0, total: 1 }, failures: { s: 'Przerwano.' } }] });
    win.eval(await readFile('dist/browser/report-info.js', 'utf8'));
    win.eval(await readFile('dist/browser/cloze-generation.js', 'utf8'));
    await new Promise(resolve => setTimeout(resolve, 0));
    const detail = win.document.querySelector('[data-cloze-job-details="one"]'); detail.focus(); detail.click();
    assert.match(win.document.getElementById('cloze-job-dialog-items').textContent, /casa — dom/);
    win.document.getElementById('cloze-job-dialog').close(); assert.equal(win.document.activeElement, detail);
    const info = win.document.querySelector('[data-report-info="exercise:one"]'); info.focus(); info.click();
    assert.match(win.document.getElementById('report-info-message').textContent, /Przerwano/);
    win.document.getElementById('report-info-dialog').close(); assert.equal(win.document.activeElement, info);
  } finally { dom.window.close(); }
});
