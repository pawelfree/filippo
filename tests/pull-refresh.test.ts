import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM, VirtualConsole } from 'jsdom';

async function setup(standalone: boolean) {
  const errors: string[] = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (error) => errors.push(error.message));
  const dom = new JSDOM('<!doctype html><body><main><p>Treść</p><input></main></body>', { url: 'https://example.test/', runScripts: 'outside-only', virtualConsole });
  const win = dom.window as any;
  Object.defineProperty(win.navigator, 'standalone', { value: standalone });
  win.eval(await readFile('dist/browser/navigation.js', 'utf8'));
  const touch = (target: Element, type: string, x: number, y: number) => {
    const event = new win.Event(type, { bubbles: true });
    Object.defineProperty(event, 'touches', { value: type === 'touchend' ? [] : [{ clientX: x, clientY: y }] });
    target.dispatchEvent(event);
  };
  return { dom, win, errors, touch };
}

test('pull refresh activates only for a downward gesture at the top in an iOS home screen app', async () => {
  const { dom, win, errors, touch } = await setup(true);
  const page = win.document.querySelector('p');
  const indicator = win.document.querySelector('.pull-refresh-indicator');
  touch(page, 'touchstart', 10, 10); touch(page, 'touchmove', 10, 50);
  assert.equal(indicator.textContent, 'Przeciągnij, aby odświeżyć');
  touch(page, 'touchend', 10, 50);
  assert.equal(indicator.hidden, true); assert.equal(errors.length, 0);
  touch(page, 'touchstart', 10, 10); touch(page, 'touchmove', 10, 100);
  assert.equal(indicator.textContent, 'Puść, aby odświeżyć');
  touch(page, 'touchend', 10, 100);
  assert.equal(indicator.textContent, 'Odświeżanie…');
  assert.match(errors.join(' '), /navigation/i);
  dom.window.close();
});

test('pull refresh ignores Android, scrolled pages, horizontal gestures and form controls', async () => {
  const other = await setup(false);
  assert.equal(other.win.document.querySelector('.pull-refresh-indicator'), null);
  other.dom.window.close();
  const { dom, win, errors, touch } = await setup(true);
  const page = win.document.querySelector('p');
  const indicator = win.document.querySelector('.pull-refresh-indicator');
  Object.defineProperty(win, 'scrollY', { configurable: true, value: 10 });
  touch(page, 'touchstart', 10, 10); touch(page, 'touchmove', 10, 100); touch(page, 'touchend', 10, 100);
  Object.defineProperty(win, 'scrollY', { configurable: true, value: 0 });
  touch(page, 'touchstart', 10, 10); touch(page, 'touchmove', 100, 30); touch(page, 'touchend', 100, 30);
  const input = win.document.querySelector('input');
  touch(input, 'touchstart', 10, 10); touch(input, 'touchmove', 10, 100); touch(input, 'touchend', 10, 100);
  assert.equal(indicator.hidden, true); assert.equal(errors.length, 0);
  dom.window.close();
});
