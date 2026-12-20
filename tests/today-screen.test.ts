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

test('today displays the total new meanings, daily progress and combined streak', async () => {
  const dom = makeScreen({ dueCount: 0, newCount: 2, totalNewCount: 83, nextDueAt: null, daily: { completed: 3, total: 5, target: 30, dailyLimit: 30, currentStreak: 2, longestStreak: 8, historyIncomplete: true } });
  try {
    await tick();
    const doc = dom.window.document;
    assert.equal(doc.getElementById('today-daily-progress')!.textContent, '3 / 5');
    assert.equal(doc.getElementById('today-total-new')!.textContent, '83');
    assert.equal(doc.getElementById('today-total-new')!.nextElementSibling!.textContent, 'Wszystkie dostępne nowe znaczenia');
    assert.equal(doc.getElementById('today-streak')!.textContent, '2 / 8');
    assert.equal(doc.getElementById('today-daily-target'), null);
    assert.equal(doc.getElementById('today-new'), null);
    assert.equal(doc.getElementById('today-longest-streak'), null);
    assert.equal(doc.querySelectorAll('.today-count').length, 4);
    assert.match(doc.getElementById('daily-plan-note')!.textContent!, /5 z zaplanowanych 30/);
    assert.match(doc.getElementById('daily-plan-note')!.textContent!, /zalicza dzień do serii/);
    assert.match(doc.getElementById('daily-history-note')!.textContent!, /Brakuje danych/);
    assert.equal(doc.getElementById('daily-plan-form'), null);
  } finally { dom.window.close(); }
});

test('today explains that a day without available meanings does not break the streak', async () => {
  const dom = makeScreen({ dueCount: 0, newCount: 0, totalNewCount: 0, nextDueAt: null, daily: { completed: 0, total: 0, target: 30, dailyLimit: 30, currentStreak: 2, longestStreak: 8 } }, { total: 4 });
  try { await tick(); assert.match(dom.window.document.getElementById('daily-plan-note')!.textContent!, /nie przerywa serii/); assert.equal(dom.window.document.getElementById('today-total-new')!.textContent, '0'); assert.equal(dom.window.document.getElementById('today-primary')!.hidden, true); }
  finally { dom.window.close(); }
});

test('a finished daily package allows learning more available meanings', async () => {
  const dom = makeScreen({ dueCount: 0, newCount: 4, totalNewCount: 4, nextDueAt: null, daily: { completed: 5, total: 5, target: 5, currentStreak: 2, longestStreak: 8 } }, { total: 9 });
  try { await tick(); assert.equal(dom.window.document.getElementById('today-total-new')!.textContent, '4'); assert.equal(dom.window.document.getElementById('today-primary')!.hidden, false); assert.equal(dom.window.document.getElementById('today-primary')!.textContent, 'Ucz się nowych'); }
  finally { dom.window.close(); }
});

test('a server without the total count does not present the daily count as the total', async () => {
  const dom = makeScreen({ dueCount: 0, newCount: 3, nextDueAt: null }, { total: 10 });
  try { await tick(); assert.equal(dom.window.document.getElementById('today-total-new')!.textContent, '—'); assert.equal(dom.window.document.getElementById('today-primary')!.hidden, false); }
  finally { dom.window.close(); }
});

test('today offers continuation before due reviews and new material', async () => {
  const dom = makeScreen({ dueCount: 2, newCount: 4, totalNewCount: 42, nextDueAt: null }, { assignmentId: 'session', session: { status: 'ready', finished: false } });
  try {
    await tick();
    assert.equal(dom.window.document.getElementById('today-primary')!.textContent, 'Kontynuuj naukę');
    assert.equal(dom.window.document.getElementById('today-due')!.textContent, '2');

    assert.equal(dom.window.document.getElementById('today-total-new')!.textContent, '42');
    assert.equal(dom.window.document.querySelectorAll('#today-actions a:not([hidden])').length, 1);
    assert.match((dom.window.document.getElementById('today-primary') as HTMLAnchorElement).href, /resume=session/);
  } finally { dom.window.close(); }
});

test('today explains an outdated server that returns HTML instead of API data', async () => {
  const dom = makeScreen({}, { htmlResponse: true });
  try {
    await tick();
    assert.match(dom.window.document.getElementById('today-error')!.textContent!, /uruchom ponownie serwer/i);
    assert.doesNotMatch(dom.window.document.getElementById('today-error')!.textContent!, /pattern/i);
    assert.equal(dom.window.document.getElementById('today-due')!.textContent, '—');
  } finally { dom.window.close(); }
});

test('today offers a server session after local state is lost', async () => {
  const dom = makeScreen({ dueCount: 1, newCount: 0 }, { active: { id: 'server-session', status: 'ready' } });
  try {
    await tick();
    assert.equal(dom.window.document.getElementById('today-primary')!.textContent, 'Kontynuuj naukę');
    assert.match((dom.window.document.getElementById('today-primary') as HTMLAnchorElement).href, /resume=server-session/);
  } finally { dom.window.close(); }
});

test('today distinguishes reviews, new material, empty vocabulary and a future review', async () => {
  for (const [overview, options, expected, addVisible] of [
    [{ dueCount: 1, newCount: 3, nextDueAt: null }, {}, 'Powtórz teraz', false],
    [{ dueCount: 0, newCount: 3, nextDueAt: null }, {}, 'Ucz się nowych', false],
    [{ dueCount: 0, newCount: 0, nextDueAt: null }, { total: 0 }, '', true],
    [{ dueCount: 0, newCount: 0, nextDueAt: '2026-12-10T12:00:00.000Z' }, {}, '', false],
  ] as const) {
    const dom = makeScreen(overview, options);
    try {
      await tick();
      assert.equal(dom.window.document.getElementById('today-primary')!.hidden, !expected);
      if (expected) assert.equal(dom.window.document.getElementById('today-primary')!.textContent, expected);
      if (expected === 'Powtórz teraz') assert.match((dom.window.document.getElementById('today-primary') as HTMLAnchorElement).href, /start=review/);
      if (expected === 'Ucz się nowych') assert.match((dom.window.document.getElementById('today-primary') as HTMLAnchorElement).href, /start=new/);
      assert.equal(dom.window.document.getElementById('today-add')!.hidden, !addVisible);
      if (overview.nextDueAt) assert.match(dom.window.document.getElementById('today-status')!.textContent!, /Następna powtórka/);
    } finally { dom.window.close(); }
  }
});

test('today displays an error instead of empty counters and supports retry', async () => {
  const dom = makeScreen({}, { failOverview: true });
  try {
    await tick();
    assert.equal(dom.window.document.getElementById('today-error')!.hidden, false);
    assert.equal(dom.window.document.getElementById('today-retry')!.hidden, false);
    assert.equal(dom.window.document.getElementById('today-due')!.textContent, '—');
  } finally { dom.window.close(); }
});

test('today shows the next review time even when new meanings are available', async () => {
  const dom = makeScreen({ dueCount: 0, newCount: 13, nextDueAt: '2026-12-10T12:42:00.000Z' }, { total: 63 });
  try {
    await tick();
    assert.match(dom.window.document.getElementById('today-status')!.textContent!, /Możesz rozpocząć naukę nowych znaczeń/);
    assert.match(dom.window.document.getElementById('today-status')!.textContent!, /Następna powtórka/);
    assert.equal(dom.window.document.getElementById('today-primary')!.textContent, 'Ucz się nowych');
  } finally { dom.window.close(); }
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
    assert.equal(window.document.getElementById('today-primary')!.textContent, 'Powtórz teraz');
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
