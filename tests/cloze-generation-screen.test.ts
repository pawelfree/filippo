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
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.match(dom.window.document.getElementById('cloze-jobs')!.textContent!, /2 z 5 znaczeń wymagających ćwiczeń/);
    assert.match(dom.window.document.getElementById('cloze-jobs')!.textContent!, /pagnotta — utrzymanie/);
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
      ? { dueCount: 0, reinforcementCount: 0, newCount: 0 }
      : [{ id: 'older', createdAt: '2026-11-03T10:00:00.000Z', status: 'failed', requestedCount: 10, generation: { processed: 2 }, failures: {} }] });
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.match(dom.window.document.getElementById('cloze-jobs')!.textContent!, /Brak zapisanego postępu/);
    assert.doesNotMatch(dom.window.document.getElementById('cloze-jobs')!.textContent!, /2 z 10/);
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
      if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 0, reinforcementCount: 0, newCount: 0 }) };
      reads += 1;
      if (reads === 1) await first;
      return { ok: true, json: async () => [] };
    };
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

