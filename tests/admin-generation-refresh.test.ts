import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

test('exercise history recovers from refresh errors and retains focus', async () => {
  const dom = new JSDOM(await readFile('public/cloze-generation.html', 'utf8'), { url: 'http://localhost/', runScripts: 'outside-only' });
  try {
    const win = dom.window as any; let fail = false, status = 'running';
    win.fetch = async () => ({ ok: !fail, status: 503, json: async () => [{ id: 'one', source: 'exercise', status, createdAt: '2026-12-23' }] });
    win.eval(await readFile('dist/browser/report-info.js', 'utf8')); win.eval(await readFile('dist/browser/cloze-generation.js', 'utf8'));
    const section = win.document.getElementById('cloze-history');
    section.dispatchEvent(new win.Event('filippo:report-load')); await tick();
    win.document.querySelector('[data-report-info="exercise:one"]').focus();
    status = 'ready'; section.dispatchEvent(new win.Event('filippo:report-load')); await tick();
    assert.equal(win.document.activeElement?.dataset.reportInfo, 'exercise:one');
    fail = true; section.dispatchEvent(new win.Event('filippo:report-load')); await tick();
    assert.match(win.document.getElementById('cloze-jobs').textContent, /Nie udało się/);
    fail = false; section.dispatchEvent(new win.Event('filippo:report-load')); await tick();
    assert.match(win.document.getElementById('cloze-jobs').textContent, /one/);
  } finally { dom.window.close(); }
});
