import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test('administration filters meaning generation jobs and retries failures', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze-generation.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/lexical-generation-jobs.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/cloze-generation.html', runScripts: 'outside-only' });
  try {
    let retried = false, fail = true;
    (dom.window as any).fetch = async (_path: string, options?: RequestInit) => {
      if (options?.method === 'POST') {
        if (fail) return { ok: false, status: 503, json: async () => ({ message: 'Błąd ponawiania.' }) };
        retried = true; return { ok: true, json: async () => ({ id: 'new', status: 'queued' }) };
      }
      return { ok: true, json: async () => [
        ...(retried ? [{ id: 'new', items: ['casa'], status: 'queued', createdAt: '2026-12-09T12:00:00Z' }] : []),
        { id: 'old', items: ['casa'], status: 'failed', errorMessage: 'Brak połączenia.', createdAt: '2026-12-09T10:00:00Z' },
      ] };
    };
    dom.window.eval(script); await tick();
    assert.match(dom.window.document.getElementById('lexical-jobs')!.textContent!, /casa.*Przerwane.*Brak połączenia/s);
    const retry = dom.window.document.querySelector<HTMLButtonElement>('#lexical-jobs button')!;
    retry.click(); await tick();
    assert.match(dom.window.document.getElementById('lexical-job-error')!.textContent!, /Błąd ponawiania/);
    fail = false; retry.click(); await tick();
    assert.equal(retried, true);
    assert.match(dom.window.document.getElementById('lexical-jobs')!.textContent!, /W kolejce/);
    const selected = dom.window.document.querySelector('#lexical-job-tabs [aria-selected="true"]')!;
    assert.match(selected.textContent!, /W kolejce/);
  } finally { dom.window.close(); }
});

test('proposals show current generation status without replacing edited proposals on refresh', async () => {
  const html = await readFile(join(process.cwd(), 'public/generation-proposals.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/generation-proposals.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/generation-proposals.html', runScripts: 'outside-only' });
  try {
    let jobReads = 0, proposalReads = 0;
    (dom.window as any).fetch = async (path: string) => {
      if (path.endsWith('/generation-jobs')) { jobReads++; return { ok: true, status: 200, json: async () => [{ status: 'running' }] }; }
      proposalReads++; return { ok: true, status: 200, json: async () => [{ id: 'p', lexical_item_it: 'casa', part_of_speech: 'noun', definition_it: 'abitazione', definition_pl: 'dom', examples: [], matches: [] }] };
    };
    dom.window.eval(script); await tick();
    assert.equal(dom.window.document.getElementById('jobs'), null);
    assert.match(dom.window.document.getElementById('job-notice-text')!.textContent!, /Trwa lub oczekuje/);
    const input = dom.window.document.querySelector<HTMLTextAreaElement>('#proposals textarea')!;
    input.value = 'moja poprawka';
    (dom.window.document.getElementById('job-notice-refresh') as HTMLButtonElement).click(); await tick();
    assert.equal(jobReads, 2);
    assert.equal(proposalReads, 1);
    assert.equal(input.value, 'moja poprawka');
  } finally { dom.window.close(); }
});

test('a job-status error does not prevent reviewing proposals', async () => {
  const html = await readFile(join(process.cwd(), 'public/generation-proposals.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/generation-proposals.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/generation-proposals.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async (path: string) => path.endsWith('/generation-jobs')
      ? { ok: false, status: 503, json: async () => ({ message: 'Błąd' }) }
      : { ok: true, status: 200, json: async () => [{ id: 'p', lexical_item_it: 'casa', part_of_speech: 'noun', definition_it: 'abitazione', definition_pl: 'dom', examples: [], matches: [] }] };
    dom.window.eval(script); await tick();
    assert.equal(dom.window.document.getElementById('job-notice')!.hidden, false);
    assert.match(dom.window.document.getElementById('job-notice-text')!.textContent!, /Nie udało się sprawdzić/);
    assert.match(dom.window.document.getElementById('proposals')!.textContent!, /casa/);
  } finally { dom.window.close(); }
});
