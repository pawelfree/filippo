import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';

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
