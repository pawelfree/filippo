import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { DefaultScheduler } from 'ts-fsrs';

test('FSRS settings display effective defaults, save edits, and report errors', async () => {
  const html = await readFile('public/fsrs-config.html', 'utf8');
  const script = await readFile('dist/browser/fsrs-config.js', 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/fsrs-config.html', runScripts: 'outside-only' });
  const config = (await DefaultScheduler({ version: 'FSRS-7' })).config;
  let submitted: any;
  dom.window.fetch = (async (_url: any, options: any) => {
    if (options?.method === 'PUT') {
      submitted = JSON.parse(options.body).overrides;
      if (submitted.desiredRetention === 0.5) return { ok: false, json: async () => ({ message: 'Błąd ustawień' }) } as Response;
      const effective = (await DefaultScheduler({ version: 'FSRS-7', ...submitted })).config;
      return { ok: true, json: async () => ({ modelVersion: 'FSRS-7', revision: 2, effective }) } as Response;
    }
    return { ok: true, json: async () => ({ modelVersion: 'FSRS-7', revision: 1, effective: config }) } as Response;
  }) as typeof fetch;
  dom.window.eval(script);
  await new Promise((resolve) => setTimeout(resolve, 0));
  const doc = dom.window.document;
  const input = (id: string) => doc.getElementById(id) as HTMLInputElement;
  assert.equal(input('desiredRetention').value, '0.9');
  assert.equal(input('enableShortTerm').checked, true);
  input('desiredRetention').value = '0.92';
  input('enableShortTerm').checked = false;
  doc.querySelector('form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(submitted.desiredRetention, 0.92);
  assert.equal(submitted.enableShortTerm, false);
  assert.match(doc.querySelector('#fsrs-version')!.textContent!, /Ustawienia zapisane/);
  input('desiredRetention').value = '0.5';
  doc.querySelector('form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.match(doc.querySelector('#fsrs-error')!.textContent!, /Błąd ustawień/);
  dom.window.close();
});


test('an outdated server response explains why settings cannot be displayed', async () => {
  const html = await readFile('public/fsrs-config.html', 'utf8');
  const script = await readFile('dist/browser/fsrs-config.js', 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/fsrs-config.html', runScripts: 'outside-only' });
  dom.window.fetch = (async () => ({ ok: true, headers: { get: () => 'text/html' } })) as unknown as typeof fetch;
  dom.window.eval(script);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.match(dom.window.document.querySelector('#fsrs-error')!.textContent!, /serwer nie obsługuje ustawień FSRS/);
  assert.equal(dom.window.document.querySelector('form')!.hidden, true);
  dom.window.close();
});

test('optimization shows a comparison and applies only after explicit action', async () => {
  const html = await readFile('public/fsrs-config.html', 'utf8');
  const script = await readFile('dist/browser/fsrs-config.js', 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/fsrs-config.html', runScripts: 'outside-only' });
  const effective = (await DefaultScheduler({ version: 'FSRS-7' })).config;
  let applied: any;
  dom.window.fetch = (async (url: any, options: any) => {
    if (url.endsWith('/analyze')) return { ok: true, json: async () => ({ revision: 1, weights: effective.weights, reviews: 500, cards: 100, trainCount: 300, testCount: 80, before: 0.6, after: 0.5 }) } as Response;
    if (url.endsWith('/apply')) { applied = JSON.parse(options.body); return { ok: true, json: async () => ({}) } as Response; }
    return { ok: true, json: async () => ({ modelVersion: 'FSRS-7', revision: applied ? 2 : 1, effective }) } as Response;
  }) as typeof fetch;
  dom.window.eval(script);
  await new Promise(resolve => setTimeout(resolve, 0));
  (dom.window.document.getElementById('desiredRetention') as HTMLInputElement).value = '0.95';
  (dom.window.document.getElementById('fsrs-optimize') as HTMLButtonElement).click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.match(dom.window.document.getElementById('fsrs-optimize-comparison')!.textContent!, /lepiej przewidywały/);
  assert.equal(applied, undefined);
  (dom.window.document.getElementById('fsrs-optimize-apply') as HTMLButtonElement).click();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(applied.revision, 1);
  assert.equal((dom.window.document.getElementById('desiredRetention') as HTMLInputElement).value, '0.95');
  assert.match(dom.window.document.getElementById('fsrs-optimize-status')!.textContent!, /Zapisano/);
  dom.window.close();
});
