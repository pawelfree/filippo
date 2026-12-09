import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

test('opening another navigation menu closes the previous one; Escape and outside click dismiss it', async () => {
  const html = await readFile(join(process.cwd(), 'public/index.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/navigation.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
  try {
    dom.window.eval(script);
    const menus = [...dom.window.document.querySelectorAll<HTMLDetailsElement>('.page-nav details.lexical-menu')];
    assert.equal(menus.length, 2);
    const learning = dom.window.document.querySelector<HTMLAnchorElement>('.page-nav > a[href="/cloze.html"]')!;
    assert.equal(learning.textContent, 'Nauka');
    const summaries = menus.map((menu) => menu.querySelector('summary')!);
    summaries[0].click(); summaries[1].click();
    assert.deepEqual(menus.map((menu) => menu.open), [false, true]);
    summaries[1].dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.deepEqual(menus.map((menu) => menu.open), [false, false]);
    assert.equal(dom.window.document.activeElement, summaries[1]);
    summaries[0].click();
    dom.window.document.querySelector<HTMLElement>('main')!.click();
    assert.equal(menus[0].open, false);
  } finally { dom.window.close(); }
});

test('every page with the shared navigation loads its behavior', async () => {
  for (const file of (await readdir('public')).filter((name) => name.endsWith('.html'))) {
    const html = await readFile(join('public', file), 'utf8');
    if (html.includes('class="page-nav"')) {
      assert.match(html, /src="\/assets\/navigation\.js"/, file);
      assert.match(html, /<a href="\/cloze\.html"[^>]*>Nauka<\/a>/, file);
      assert.doesNotMatch(html, /<summary[^>]*>Nauka<\/summary>/, file);
    }
  }
});
