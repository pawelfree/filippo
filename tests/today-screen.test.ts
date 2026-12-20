import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';

const html = readFileSync(join(process.cwd(), 'public/index.html'), 'utf8');
const script = readFileSync(join(process.cwd(), 'dist/browser/today.js'), 'utf8');
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function makeScreen(overview: unknown, options: { session?: unknown; assignmentId?: string; active?: unknown; total?: number; failOverview?: boolean; htmlResponse?: boolean } = {}) {
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
  if (options.assignmentId) dom.window.localStorage.setItem('filippo.cloze.assignment', options.assignmentId);
  (dom.window as any).fetch = async (path: string) => {
    if (path === '/api/today') return { ok: !options.failOverview, status: 503, headers: { get: () => options.htmlResponse ? 'text/html' : 'application/json' }, json: async () => { if (options.htmlResponse) throw new SyntaxError('The string did not match the expected pattern.'); return { ...overview as object, activeAssignment: options.active ?? null, vocabularyCount: options.total ?? 0 }; } };
    if (path.startsWith('/api/cloze/assignments/')) return { ok: true, json: async () => options.session };
    if (path === '/api/lexical-senses?page=1') return { ok: true, json: async () => ({ total: options.total ?? 0 }) };
    throw new Error(`Unexpected request: ${path}`);
  };
  dom.window.eval(script);
  return dom;
}

test('learning home shows independent actions and daily progress', async () => {
  const dom = makeScreen({ dueCount: 2, newCount: 4, totalNewCount: 4, daily: { completed: 3, total: 5, target: 5, currentStreak: 2, longestStreak: 8 } }, { total: 10 });
  try {
    await tick(); const doc = dom.window.document;
    assert.equal(doc.getElementById('today-due')!.textContent, '2');
    assert.equal(doc.getElementById('today-total-new')!.textContent, '4');
    assert.equal(doc.getElementById('today-daily-progress')!.textContent, '3 / 5');
    assert.equal((doc.getElementById('today-daily-bar') as HTMLProgressElement).value, 3);
    assert.equal(doc.getElementById('today-streak')!.textContent, '2 / 8');
    assert.equal(doc.getElementById('today-review')!.hidden, false);
    assert.equal(doc.getElementById('today-new')!.hidden, false);
    assert.equal(doc.getElementById('today-blocked')!.hidden, true);
  } finally { dom.window.close(); }
});

test('learning after a completed daily package remains available', async () => {
  const dom = makeScreen({ dueCount: 0, newCount: 4, daily: { completed: 5, total: 5, target: 5, currentStreak: 2, longestStreak: 8 } }, { total: 9 });
  try { await tick(); assert.equal(dom.window.document.getElementById('today-new')!.hidden, false); } finally { dom.window.close(); }
});

test('blocked exercises are explained only when neither mode is available', async () => {
  for (const available of [0, 1]) {
    const dom = makeScreen({ dueCount: available, newCount: 0, blockedCount: 6 }, { total: 6 });
    try { await tick(); assert.equal(dom.window.document.getElementById('today-blocked')!.hidden, !!available); } finally { dom.window.close(); }
  }
});

test('active exercise keeps its own action available even when its counter is zero', async () => {
  const dom = makeScreen({ dueCount: 0, newCount: 1 }, { assignmentId: 'old', session: { status: 'ready', finished: false, current: { kind: 'due' } }, total: 2 });
  try { await tick(); assert.equal(dom.window.document.getElementById('today-review')!.hidden, false); assert.equal(dom.window.document.getElementById('today-new')!.hidden, false); assert.equal(dom.window.localStorage.getItem('filippo.cloze.assignment.review'), 'old'); } finally { dom.window.close(); }
});

test('empty vocabulary and server errors are distinct', async () => {
  const empty = makeScreen({ dueCount: 0, newCount: 0 }, { total: 0 });
  const error = makeScreen({}, { failOverview: true });
  const old = makeScreen({}, { htmlResponse: true });
  try { await tick(); assert.equal(empty.window.document.getElementById('today-add')!.hidden, false); assert.equal(error.window.document.getElementById('today-error')!.hidden, false); assert.match(old.window.document.getElementById('today-error')!.textContent!, /uruchom ponownie serwer/i); } finally { empty.window.close(); error.window.close(); old.window.close(); }
});

test('today refreshes at the due time, every ten minutes and when the tab becomes visible', async () => {
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    let due = false, calls = 0, interval = 0, scheduled: (() => void) | undefined, periodic: (() => void) | undefined;
    (window as any).setTimeout = (callback: () => void) => { scheduled = callback; return 1; };
    (window as any).clearTimeout = () => {};
    (window as any).setInterval = (callback: () => void, ms: number) => { periodic = callback; interval = ms; return 2; };
    (window as any).fetch = async () => ({ ok: true, headers: { get: () => 'application/json' }, json: async () => {
      calls++; return { dueCount: due ? 1 : 0, newCount: 0, nextDueAt: due ? null : new Date(Date.now() + 60_000).toISOString(), activeAssignment: null, vocabularyCount: 1 };
    } });
    window.eval(script); await tick();
    assert.equal(interval, 600_000);
    assert.ok(scheduled);
    due = true; scheduled!(); await tick();
    assert.equal(window.document.getElementById('today-due')!.textContent, '1');
    assert.equal(window.document.getElementById('today-review')!.hidden, false);
    const previous = calls; periodic!(); await tick();
    assert.equal(calls, previous + 1);
    Object.defineProperty(window.document, 'visibilityState', { configurable: true, value: 'visible' });
    window.document.dispatchEvent(new window.Event('visibilitychange')); await tick();
    assert.equal(calls, previous + 2);
  } finally { dom.window.close(); }
});

test('today ignores an older delayed refresh after a newer response', async () => {
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    let periodic: (() => void) | undefined, release: ((value: any) => void) | undefined, requests = 0;
    (window as any).setInterval = (callback: () => void) => { periodic = callback; return 1; };
    const response = (count: number) => ({ ok: true, headers: { get: () => 'application/json' }, json: async () => ({ dueCount: count, newCount: 0, nextDueAt: null, activeAssignment: null, vocabularyCount: 1 }) });
    (window as any).fetch = async () => { requests++; return requests === 2 ? new Promise((resolve) => { release = resolve; }) : response(requests === 1 ? 0 : 2); };
    window.eval(script); await tick();
    periodic!(); periodic!(); await tick();
    assert.equal(window.document.getElementById('today-due')!.textContent, '2');
    release!(response(1)); await tick();
    assert.equal(window.document.getElementById('today-due')!.textContent, '2');
  } finally { dom.window.close(); }
});
