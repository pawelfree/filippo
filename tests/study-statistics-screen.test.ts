import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';

test('schedule totals the selected days including today and excluding overdue and beyond', async () => {
  const html = await readFile(join(process.cwd(), 'public/study-statistics.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/study-statistics.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/study-statistics.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async (path: string) => ({ ok: true, json: async () => {
      if (path.endsWith('/memory')) return { asOf: '2026-10-25T12:00:00Z', count: 0, distributions: {} };
      const short = path.includes('schedule=7d');
      return { asOf: '2026-10-25T12:00:00Z', scheduleRange: short ? '7d' : '30d', summary: {}, retention: {}, history: [], scheduled: { overdue: 5, today: 2, beyond: 9, days: [{ day: '2026-10-25', count: 2 }, { day: '2026-10-26', count: short ? 3 : 7 }] } };
    } });
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const cards = () => [...dom.window.document.querySelectorAll('#schedule-summary .statistics-card')].map((card) => card.textContent?.replace(/\s+/g, ' ').trim());
    assert.match(cards()[2]!, /Zaplanowane w ciągu 30 dni\s*9/);
    assert.match(cards()[3]!, /Poza kolejnymi 30 dniami/);
    const select = dom.window.document.getElementById('schedule-range') as HTMLSelectElement;
    select.value = '7d'; select.dispatchEvent(new dom.window.Event('change'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.match(cards()[2]!, /Zaplanowane w ciągu 7 dni\s*5/);
  } finally { dom.window.close(); }
});

test('schedule shows today as its first day even when no review is due', async () => {
  const html = await readFile(join(process.cwd(), 'public/study-statistics.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/study-statistics.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/study-statistics.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async (path: string) => ({ ok: true, json: async () => path.endsWith('/memory')
      ? { asOf: '2026-10-25T12:00:00Z', count: 0, invalidCount: 0, distributions: {} }
      : { asOf: '2026-10-25T12:00:00Z', scheduleRange: '30d', summary: {}, retention: {}, history: [], scheduled: { overdue: 0, today: 0, beyond: 0, days: [{ day: '2026-10-25', count: 0 }, { day: '2026-10-26', count: 0 }] } } });
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const first = dom.window.document.querySelector('#schedule-table tbody tr')!;
    assert.match(first.textContent!, /Dziś/);
    assert.match(first.textContent!, /0/);
    assert.match(dom.window.document.getElementById('schedule-caption')!.textContent!, /od dziś/);
  } finally { dom.window.close(); }
});

test('history shows only FSRS grades in its legend and table', async () => {
  const html = await readFile(join(process.cwd(), 'public/study-statistics.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/study-statistics.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/study-statistics.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async (path: string) => ({ ok: true, json: async () => path.endsWith('/memory')
      ? { asOf: '2026-10-25T12:00:00Z', count: 0, invalidCount: 0, distributions: {} }
      : { asOf: '2026-10-25T12:00:00Z', scheduleRange: '30d', summary: {}, retention: {}, history: [{ day: '2026-10-25', again: 1, hard: 2, good: 3, easy: 4 }], scheduled: { overdue: 0, today: 0, beyond: 0, days: [] } } });
    dom.window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
    const history = dom.window.document.getElementById('history-heading')!.closest('section')!;
    assert.doesNotMatch(history.textContent!, /utrwale/i);
    assert.equal(history.querySelectorAll('#history-table thead th').length, 5);
    assert.equal(history.querySelectorAll('#history-table tbody tr:first-child > *').length, 5);
    assert.equal(history.querySelectorAll('.chart-legend > button').length, 4);
    assert.match(history.querySelector('#history-chart')!.textContent!, /10/);
    for (const file of ['lexical-senses.css', 'study-statistics.css']) {
      const style = dom.window.document.createElement('style');
      style.textContent = await readFile(join(process.cwd(), 'dist/browser', file), 'utf8');
      dom.window.document.head.append(style);
    }
    const legend = history.querySelector<HTMLElement>('#history-legend')!;
    const chart = history.querySelector<HTMLElement>('#history-chart')!;
    assert.notEqual(legend.parentElement, chart, 'legend is outside the scrolling chart');
    const good = legend.querySelectorAll<HTMLButtonElement>('button')[2];
    assert.equal(dom.window.getComputedStyle(good).backgroundColor, 'rgba(0, 0, 0, 0)');
    good.dispatchEvent(new dom.window.MouseEvent('mouseenter'));
    assert.equal(chart.dataset.highlight, 'good');
    good.dispatchEvent(new dom.window.MouseEvent('mouseleave'));
    assert.equal(chart.dataset.highlight, undefined);
    good.focus(); assert.equal(chart.dataset.highlight, 'good');
    good.blur(); assert.equal(chart.dataset.highlight, undefined);
  } finally { dom.window.close(); }
});

test('simulation displays only review and new-meaning metrics', async () => {
  const html = await readFile(join(process.cwd(), 'public/study-simulation.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/study-simulation.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/study-simulation.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async () => ({ ok: true, json: async () => ({ asOf: '2026-10-25T12:00:00Z', timeZone: 'Europe/Warsaw', horizonDays: 30, runs: 100, seed: 20261026, newPerDay: 0, actualNewAvailable: 0, assumptions: { positiveRatingSource: 'good-fallback', newRatingSource: 'good-fallback' }, sampleSizes: { positive: 0, firstNew: 0, formal: 0 }, warnings: [], daily: [{ day: '2026-10-25', formalMean: 2, formalP10: 1, formalP90: 3, newMean: 0 }] }) });
    dom.window.eval(script);
    dom.window.document.getElementById('simulation-form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.doesNotMatch(dom.window.document.body.textContent!, /utrwale/i);
    assert.equal(dom.window.document.querySelectorAll('#simulation-summary .statistics-card').length, 2);
    assert.equal(dom.window.document.querySelectorAll('#simulation-table tbody tr:first-child > *').length, 5);
  } finally { dom.window.close(); }
});
