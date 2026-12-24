import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const finding = (id: string, attempts: number, valid = true) => ({ id, hash: `${id}-${attempts}`, lexicalItem: id, definition: 'znaczenie', structurallyValid: valid, attempts, explanation: 'uwaga', sentences_it: ['Test.'], sentence_pl: 'Test.' });

async function screen() {
  const dom = new JSDOM(await readFile('public/cloze-generation.html', 'utf8'), { url: 'http://localhost/', runScripts: 'outside-only' });
  for (const section of dom.window.document.querySelectorAll<HTMLElement>('[data-admin-view="settings"]')) section.hidden = false;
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

test('only unresolved exercises are listed in a separate section', async () => {
  const { dom, script } = await screen();
  try {
    (dom.window as any).fetch = async (path: string) => path.endsWith('/job')
      ? { ok: true, json: async () => ({ status: 'ready' }) }
      : { ok: true, json: async () => ({ total: 3, accepted: 1, ids: [], invalid: [], findings: [finding('failed', 3), finding('pending', 1)], repaired: [{ lexicalItem: 'successful', status: 'ok' }] }) };
    dom.window.eval(script); for (let i = 0; i < 4; i++) await tick();
    const result = dom.window.document.getElementById('exercise-verification-result')!;
    const unresolved = dom.window.document.getElementById('exercise-unresolved')!;
    assert.match(unresolved.textContent!, /failed/);
    assert.doesNotMatch(unresolved.textContent!, /pending|successful/);
    assert.doesNotMatch(result.textContent!, /zaakceptowan|successful/i);
    const row = unresolved.querySelector('tbody tr')!;
    assert.deepEqual([...row.querySelectorAll('.exercise-verification-cell-label')].map((label) => label.textContent), ['Słowo i znaczenie', 'Ćwiczenie', 'Uwaga', 'Decyzja']);
    assert.deepEqual([...row.querySelectorAll('button')].map((button) => button.textContent), ['Jest dobrze', 'Usuń ćwiczenie']);
  } finally { dom.window.close(); }
});

test('verification history distinguishes automatic, manual and unknown origins', async () => {
  const { dom, script } = await screen();
  try {
    (dom.window as any).fetch = async (path: string) => {
      if (path.endsWith('/jobs')) return { ok: true, json: async () => ['automatic', 'manual', 'unknown'].map(origin => ({ origin, status: 'ready', createdAt: '2026-12-18T19:00:00Z' })) };
      if (path.endsWith('/job')) return { ok: true, json: async () => ({ status: 'ready' }) };
      return { ok: true, json: async () => ({ total: 0, ids: [], invalid: [], findings: [], repaired: [] }) };
    };
    dom.window.eval(script); for (let i = 0; i < 4; i++) await tick();
    const details = dom.window.document.getElementById('verification-history-details') as HTMLDetailsElement;
    details.open = true; details.dispatchEvent(new dom.window.Event('toggle'));
    for (let i = 0; i < 4; i++) await tick();
    const text = dom.window.document.getElementById('verification-history')!.textContent!;
    assert.match(text, /automatycznie/); assert.match(text, /ręcznie/); assert.match(text, /nieznany sposób/);
  } finally { dom.window.close(); }
});
