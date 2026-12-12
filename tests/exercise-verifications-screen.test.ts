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

test('verification automatically repairs existing and newly found problems and requests decisions after three attempts', async () => {
  const { dom, script } = await screen();
  try {
    let pending = ['new']; let a = 0; let b = 0; let accepted = 0;
    const calls: string[] = [];
    (dom.window as any).fetch = async (path: string, options?: RequestInit) => {
      if (options?.method === 'POST') {
        calls.push(path);
        if (path.endsWith('/a/repair')) { a++; if (a === 2) accepted++; }
        else if (path.endsWith('/new/repair')) b++;
        else pending = [];
        return { ok: true, json: async () => ({ status: 'problem' }) };
      }
      return { ok: true, json: async () => ({ total: 2, accepted, ids: pending, repaired: [], invalid: [], findings: [...(a < 2 ? [finding('a', a)] : []), ...(pending.length ? [] : [finding('new', b)])] }) };
    };
    dom.window.eval(script); await tick();
    const result = dom.window.document.getElementById('exercise-verification-result')!;
    assert.match(result.textContent!, /2 oczekujących na sprawdzenie lub poprawę, 0 do decyzji/);
    assert.equal(result.querySelector('table'), null);
    assert.doesNotMatch(result.textContent!, /Jest dobrze|Usuń ćwiczenie/);
    (dom.window.document.getElementById('verify-exercise-quality') as HTMLButtonElement).click();
    for (let i = 0; i < 12; i++) await tick();
    assert.equal(a, 2); assert.equal(b, 3);
    assert.equal(calls.filter((path) => path.endsWith('/new/repair')).length, 3);
    assert.match(result.textContent!, /0 oczekujących na sprawdzenie lub poprawę, 1 do decyzji/);
    assert.match(result.textContent!, /uwaga.*Jest dobrze.*Usuń ćwiczenie/s);
    assert.doesNotMatch(result.textContent!, /Próby poprawy/);
  } finally { dom.window.close(); }
});

test('stop waits for the current repair and resume continues from persisted attempts', async () => {
  const { dom, script } = await screen();
  try {
    let finish!: () => void; const waiting = new Promise<void>((resolve) => { finish = resolve; });
    let attempts = 0;
    (dom.window as any).fetch = async (_path: string, options?: RequestInit) => {
      if (options?.method === 'POST') { attempts++; if (attempts === 1) await waiting; return { ok: true, json: async () => ({ status: 'problem' }) }; }
      return { ok: true, json: async () => ({ total: 1, accepted: 0, ids: [], repaired: [], invalid: [finding('a', attempts, false)], findings: [] }) };
    };
    dom.window.eval(script); await tick();
    const start = dom.window.document.getElementById('verify-exercise-quality') as HTMLButtonElement;
    start.click(); await tick();
    (dom.window.document.getElementById('stop-exercise-quality') as HTMLButtonElement).click();
    finish(); for (let i = 0; i < 4; i++) await tick();
    assert.equal(attempts, 1);
    start.click(); for (let i = 0; i < 8; i++) await tick();
    assert.equal(attempts, 3);
    const buttons = Array.from(dom.window.document.querySelectorAll('tbody button'));
    assert.equal(buttons.find((button) => button.textContent === 'Jest dobrze')?.disabled, true);
    assert.equal(buttons.find((button) => button.textContent === 'Usuń ćwiczenie')?.disabled, false);
  } finally { dom.window.close(); }
});

test('technical repair error stops automatic processing and is visible', async () => {
  const { dom, script } = await screen();
  try {
    let attempts = 0;
    (dom.window as any).fetch = async (_path: string, options?: RequestInit) => {
      if (options?.method === 'POST') { attempts++; return { ok: false, status: 502, json: async () => ({ message: 'Błąd połączenia' }) }; }
      return { ok: true, json: async () => ({ total: 1, accepted: 0, ids: [], repaired: [], invalid: [], findings: [finding('a', attempts)] }) };
    };
    dom.window.eval(script); await tick();
    (dom.window.document.getElementById('verify-exercise-quality') as HTMLButtonElement).click();
    for (let i = 0; i < 5; i++) await tick();
    assert.equal(attempts, 1);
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
