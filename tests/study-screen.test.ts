import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';

test('meaning browser searches, pages and displays details without recording reviews', async () => {
  const html = await readFile(join(process.cwd(), 'public/study.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/study.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/study.html', runScripts: 'outside-only' });
  try {
    const calls: string[] = [];
    (dom.window as any).fetch = async (path: string, options?: RequestInit) => {
      calls.push(`${options?.method || 'GET'} ${path}`);
      const params = new URL(path, 'http://localhost').searchParams;
      const page = Number(params.get('page'));
      return { ok: true, json: async () => ({ page, totalPages: 2, total: 11, items: [{ id: 's', lexical_item_it: page === 1 ? 'casa' : 'ponte', definition_it: 'abitazione', definition_pl: 'dom', part_of_speech: 'noun', details: { language: 'it', schema_version: '3.0.0', glosses_pl: ['dom'], examples: [{ sentence_it: 'Sono a casa.', translation_pl: 'Jestem w domu.', origin: 'attested', evidence_id: 'e1' }], usage: { register: 'neutral', patterns_it: ['a casa'], collocations_it: ['mia casa'], constraints_pl: ['bez rodzajnika'] }, evidence: { e1: { source_type: 'dictionary', locator: 'https://example.org', supports: ['meaning', 'example'] } } } }] }) };
    };
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.match(dom.window.document.getElementById('sense-list')!.textContent!, /casa.*abitazione.*dom.*Sono a casa/s);
    assert.match(dom.window.document.getElementById('sense-list')!.textContent!, /noun · it/);
    assert.doesNotMatch(dom.window.document.getElementById('sense-list')!.textContent!, /zapis 3\.0\.0/);
    assert.match(dom.window.document.getElementById('sense-list')!.textContent!, /a casa.*mia casa.*bez rodzajnika/s);
    assert.match(dom.window.document.getElementById('sense-list')!.textContent!, /poświadczony, źródło e1/);
    assert.match(dom.window.document.getElementById('sense-list')!.textContent!, /dictionary · https:\/\/example\.org · meaning, example/);
    assert.equal(dom.window.document.querySelector<HTMLDetailsElement>('#sense-list details')!.open, true);
    const extra = dom.window.document.querySelector<HTMLDetailsElement>('#sense-list .sense-additional')!;
    assert.equal(extra.open, false);
    assert.equal(extra.querySelector('summary')!.textContent, 'Dodatkowe informacje');
    assert.match(extra.textContent!, /Sono a casa.*poświadczony/s);
    assert.match(dom.window.document.querySelector('#sense-list details > div > section')!.textContent!, /abitazione/);
    extra.querySelector('summary')!.click();
    assert.equal(extra.open, true);
    assert.equal(dom.window.document.querySelectorAll('[data-rating], [data-reset-study], [data-reset-cloze-usage]').length, 0);
    (dom.window.document.getElementById('sense-next') as HTMLButtonElement).click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.match(dom.window.document.getElementById('sense-list')!.textContent!, /ponte/);
    const input = dom.window.document.getElementById('sense-search') as HTMLInputElement;
    input.value = 'casa'; input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.ok(calls.some((call) => call.includes('page=1&search=casa')));
    assert.ok(calls.every((call) => call.startsWith('GET /api/lexical-senses?')));
  } finally { dom.window.close(); }
});

test('meaning browser shows an empty state and server errors', async () => {
  const html = await readFile(join(process.cwd(), 'public/study.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/study.js'), 'utf8');
  for (const fail of [false, true]) {
    const dom = new JSDOM(html, { url: 'http://localhost/study.html', runScripts: 'outside-only' });
    try {
      (dom.window as any).fetch = async () => ({ ok: !fail, status: 503, json: async () => fail ? { message: 'Serwer niedostępny.' } : { page: 1, totalPages: 1, total: 0, items: [] } });
      dom.window.eval(script);
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (fail) assert.match(dom.window.document.getElementById('error')!.textContent!, /Serwer niedostępny/);
      else assert.match(dom.window.document.getElementById('sense-list')!.textContent!, /Brak zapisanych znaczeń/);
    } finally { dom.window.close(); }
  }
});

test('meaning browser explains when the running server cannot supply full details', async () => {
  const html = await readFile(join(process.cwd(), 'public/study.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/study.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/study.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async () => ({ ok: true, json: async () => ({ page: 1, totalPages: 1, total: 1, items: [{ lexical_item_it: 'casa', definition_it: 'abitazione' }] }) });
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.match(dom.window.document.getElementById('status')!.textContent!, /Uruchom ponownie aplikację/);
    assert.match(dom.window.document.getElementById('sense-list')!.textContent!, /casa.*abitazione/s);
  } finally { dom.window.close(); }
});

test('meaning browser edits and deletes entries while retaining details and legacy entries', async () => {
  const html = await readFile(join(process.cwd(), 'public/study.html'), 'utf8');
  const script = await readFile(join(process.cwd(), 'dist/browser/study.js'), 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/study.html', runScripts: 'outside-only' });
  try {
    let items = [
      { id: '1', lexical_item_it: 'casa', definition_it: 'abitazione', definition_pl: 'dom', editable: true, details: { examples: [{ sentence_it: 'A casa', translation_pl: 'W domu' }] } },
      { id: '2', lexical_item_it: 'vecchio', definition_it: 'antico', definition_pl: 'stary', editable: false, details: {} },
    ];
    const calls: string[] = [];
    (dom.window as any).confirm = () => true;
    (dom.window as any).fetch = async (path: string, options?: RequestInit) => {
      calls.push(options?.method || 'GET');
      if (options?.method === 'PATCH') { const data = JSON.parse(String(options.body)); items[0] = { ...items[0], ...data }; return { ok: true, json: async () => items[0] }; }
      if (options?.method === 'DELETE') { items = items.slice(1); return { ok: true, json: async () => ({ id: '1' }) }; }
      return { ok: true, json: async () => ({ page: 1, totalPages: 1, total: items.length, items }) };
    };
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const doc = dom.window.document;
    let cards = doc.querySelectorAll<HTMLElement>('.study-sense');
    assert.match(cards[0].textContent!, /A casa/);
    assert.equal(cards[1].querySelector<HTMLButtonElement>('button')!.disabled, true);
    cards[0].querySelector<HTMLButtonElement>('button')!.click();
    let form = cards[0].querySelector('form')!;
    assert.equal(form.hidden, false);
    form.querySelectorAll('textarea')[1].value = 'mieszkanie';
    form.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    cards = doc.querySelectorAll<HTMLElement>('.study-sense');
    assert.match(cards[0].textContent!, /mieszkanie/);
    cards[0].querySelectorAll<HTMLButtonElement>('button')[1].click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.doesNotMatch(doc.getElementById('sense-list')!.textContent!, /casa/);
    assert.deepEqual(calls, ['GET', 'PATCH', 'GET', 'DELETE', 'GET']);
  } finally { dom.window.close(); }
});
