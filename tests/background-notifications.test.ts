import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

test('background errors show a nonblocking, self-dismissing notice once per event', async () => {
  const script = await readFile('dist/browser/background-notifications.js', 'utf8');
  const dom = new JSDOM('<!doctype html><body><button id="learn">Nauka</button></body>', { url: 'http://localhost/', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    (window as any).fetch = async () => ({ ok: true, headers: { get: () => 'application/json' }, json: async () => [{ id: 'event-1' }] });
    let dismiss: (() => void) | undefined;
    (window as any).setTimeout = (handler: () => void) => { dismiss = handler; return 1; };
    (window as any).setInterval = () => 1;
    window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const notice = window.document.getElementById('background-generation-notice')!;
    assert.equal(notice.hidden, false);
    assert.match(notice.textContent!, /Spróbujemy ponownie automatycznie/);
    assert.equal(notice.querySelector('button'), null);
    assert.equal((window.document.getElementById('learn') as HTMLButtonElement).disabled, false);
    dismiss!(); assert.equal(notice.hidden, true);
    window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(notice.hidden, true);
  } finally { dom.window.close(); }
});
