import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const finding = (id: string, attempts: number, valid = true) => ({ id, hash: `${id}-${attempts}`, lexicalItem: id, definition: 'znaczenie', structurallyValid: valid, attempts, explanation: 'uwaga', sentences_it: ['Test.'], sentence_pl: 'Test.' });

async function screen() {
  const dom = new JSDOM(await readFile('public/cloze-generation.html', 'utf8'), { url: 'http://localhost/', runScripts: 'outside-only' });
  const script = await readFile('dist/browser/exercise-verifications.js', 'utf8');
  return { dom, script };
}

test('verification starts a server job and restores its state after reopening', async () => {
  const { dom, script } = await screen();
  try {
    let status: string | null = null; const calls: string[] = [];
    (dom.window as any).fetch = async (path: string, options?: RequestInit) => {
      calls.push(`${options?.method || 'GET'} ${path}`);
      if (path.endsWith('/job/start')) { status = 'queued'; return { ok: true, json: async () => ({ id: 'job', status }) }; }
      if (path.endsWith('/job')) return { ok: true, json: async () => status ? { id: 'job', status } : null };
      return { ok: true, json: async () => ({ total: 1, accepted: 0, ids: ['a'], repaired: [], invalid: [], findings: [] }) };
    };
    dom.window.eval(script); for (let i = 0; i < 4; i++) await tick();
    (dom.window.document.getElementById('verify-exercise-quality') as HTMLButtonElement).click();
    for (let i = 0; i < 5; i++) await tick();
    assert.ok(calls.some(path => path.endsWith('/job/start')));
    assert.equal(calls.some(path => path.endsWith('/a/repair')), false);
    assert.equal((dom.window.document.getElementById('verify-exercise-quality') as HTMLButtonElement).disabled, true);
    assert.equal(dom.window.document.getElementById('stop-exercise-quality')!.hidden, false);
    assert.match(dom.window.document.getElementById('exercise-verification-result')!.textContent!, /Weryfikacja w toku/);
  } finally { dom.window.close(); }
});

test('stop requests the server to finish the current verification step', async () => {
  const { dom, script } = await screen();
  try {
    let status = 'running'; const calls: string[] = [];
    (dom.window as any).fetch = async (path: string, options?: RequestInit) => {
      calls.push(`${options?.method || 'GET'} ${path}`);
      if (path.endsWith('/job/stop')) { status = 'stopping'; return { ok: true, json: async () => ({ id: 'job', status }) }; }
      if (path.endsWith('/job')) return { ok: true, json: async () => ({ id: 'job', status }) };
      return { ok: true, json: async () => ({ total: 1, accepted: 0, ids: [], repaired: [], invalid: [finding('a', 1, false)], findings: [] }) };
    };
    dom.window.eval(script); for (let i = 0; i < 4; i++) await tick();
    const stop = dom.window.document.getElementById('stop-exercise-quality') as HTMLButtonElement;
    stop.click(); for (let i = 0; i < 4; i++) await tick();
    assert.ok(calls.some(path => path.endsWith('/job/stop')));
    assert.equal(stop.disabled, true);
    assert.match(stop.textContent!, /Zatrzymywanie/);
  } finally { dom.window.close(); }
});

test('server verification failure is visible', async () => {
  const { dom, script } = await screen();
  try {
    (dom.window as any).fetch = async (path: string) => path.endsWith('/job')
      ? { ok: true, json: async () => ({ id: 'job', status: 'failed', error: 'Błąd połączenia' }) }
      : { ok: true, json: async () => ({ total: 1, accepted: 0, ids: [], repaired: [], invalid: [], findings: [finding('a', 1)] }) };
    dom.window.eval(script); for (let i = 0; i < 4; i++) await tick();
    assert.match(dom.window.document.getElementById('exercise-verification-error')!.textContent!, /Błąd połączenia/);
  } finally { dom.window.close(); }
});

test('clearing the list removes displayed repairs and keeps results added while clearing', async () => {
  const dom = new JSDOM(await readFile('public/cloze-generation.html', 'utf8'), { url: 'http://localhost/', runScripts: 'outside-only' });
  const script = await readFile('dist/browser/exercise-verifications.js', 'utf8');
  try {
    let finish!: () => void;
    const waiting = new Promise<void>((resolve) => { finish = resolve; });
    const previous = JSON.stringify({ prompt: [{ text: 'Prima.' }], answer_keys: { a: { fragments: {} } }, sentence_pl: 'Przed.' });
    const entry = (id: string) => ({ id, hash: id, previous, lexicalItem: id, definition: 'znaczenie', status: 'ok', sentences_it: ['Dopo.'], sentence_pl: 'Po.' });
    let repaired = [entry('a')]; let sent: any;
    (dom.window as any).fetch = async (_path: string, options?: RequestInit) => {
      if (options?.method === 'POST') {
        sent = JSON.parse(String(options.body)); await waiting;
        repaired = repaired.filter((item) => !sent.items.some((old: any) => old.id === item.id));
        return { ok: true, json: async () => ({ cleared: 1 }) };
      }
      return { ok: true, json: async () => ({ total: 2, accepted: 2, ids: [], invalid: [], findings: [], repaired }) };
    };
    dom.window.eval(script); await tick();
    const result = dom.window.document.getElementById('exercise-verification-result')!;
    const button = Array.from(result.querySelectorAll('button')).find((node) => node.textContent === 'Wyczyść listę')!;
    button.click(); assert.equal(button.disabled, true);
    repaired.push(entry('b')); finish(); await tick(); await tick();
    assert.deepEqual(sent.items.map((item: any) => item.id), ['a']);
    assert.doesNotMatch(result.textContent!, /a — znaczenie/);
    assert.match(result.textContent!, /b — znaczenie/);
    assert.match(result.textContent!, /2 zaakceptowanych/);
  } finally { dom.window.close(); }
});
