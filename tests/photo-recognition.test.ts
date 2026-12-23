import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { PhotoRecognitionService } from '../src/lexical-senses/photo-recognition.service';

test('photo recognition uses the skill for Italian output from Polish entries', async () => {
  const oldFetch = globalThis.fetch, oldKey = process.env.OPENAI_API_KEY, oldModel = process.env.OPENAI_MODEL;
  const calls: any[] = [];
  process.env.OPENAI_API_KEY = 'test-key'; process.env.OPENAI_MODEL = 'test-model';
  globalThis.fetch = async (_url, init) => {
    calls.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ status: 'completed', output_text: JSON.stringify({ items: [{ text: 'casa', language: 'it', uncertain: true, reason: 'nieczytelne' }] }) }), { status: 200 });
  };
  try {
    const service = new PhotoRecognitionService();
    const result = await service.recognize({ image: 'data:image/jpeg;base64,YQ==' });
    assert.equal(result[0].uncertain, true);
    assert.match(calls[0].instructions, /standalone Polish entry, return its Italian equivalent/i);
    assert.match(calls[0].instructions, /remove a leading definite or indefinite article/i);
    assert.equal(calls[0].input[0].content[0].type, 'input_image');
    assert.equal(calls.length, 1);
    assert.throws(() => service.recognize({ image: 'https://example.com/image' }));
  } finally { globalThis.fetch = oldFetch; if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey; if (oldModel === undefined) delete process.env.OPENAI_MODEL; else process.env.OPENAI_MODEL = oldModel; }
});

test('each photo is submitted as a background job without waiting for recognition', async () => {
  const html = await readFile('public/lexical-senses.html', 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
  const win = dom.window as any;
  const files = [new win.File(['a'], 'lista.jpg', { type: 'image/jpeg' }), new win.File(['b'], 'ksiazka.jpg', { type: 'image/jpeg' })];
  Object.defineProperty(win.document.querySelector('#photos'), 'files', { value: files });
  win.URL.createObjectURL = () => 'blob:test'; win.URL.revokeObjectURL = () => {};
  win.Image = class { src = ''; naturalWidth = 100; naturalHeight = 100; decode() { return Promise.resolve(); } };
  win.HTMLCanvasElement.prototype.getContext = () => ({ fillRect() {}, drawImage() {} });
  win.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,YQ==';
  const calls: Array<{ path: string; body: any }> = [];
  win.fetch = async (path: string, init: RequestInit) => { calls.push({ path, body: JSON.parse(String(init.body)) }); return { ok: true, json: async () => ({ id: 'job', status: 'queued' }) }; };
  win.eval(await readFile('dist/browser/lexical-senses.js', 'utf8'));
  win.document.querySelector('#recognize-photos').click();
  for (let i = 0; i < 200 && calls.length < 2; i++) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.deepEqual(calls.map((call) => call.path), ['/api/lexical-senses/photo-jobs', '/api/lexical-senses/photo-jobs']);
  assert.deepEqual(calls.map((call) => call.body.fileName), ['lista.jpg', 'ksiazka.jpg']);
  assert.match(win.document.querySelector('#photo-progress').textContent, /Stan jest dostępny w administracji/);
  dom.window.close();
});

test('clearing photos removes the selection and recognition messages', async () => {
  const html = await readFile('public/lexical-senses.html', 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
  const win = dom.window as any;
  const input = win.document.querySelector('#photos');
  const clear = win.document.querySelector('#clear-photos');
  const file = new win.File(['a'], 'lista.jpg', { type: 'image/jpeg' });
  Object.defineProperty(input, 'files', { configurable: true, value: [file] });
  win.eval(await readFile('dist/browser/lexical-senses.js', 'utf8'));
  input.dispatchEvent(new win.Event('change'));
  assert.equal(clear.hidden, false);
  win.document.querySelector('#photo-progress').textContent = 'Przekazano zdjęcie';
  win.document.querySelector('#photo-result').textContent = 'Wynik';
  clear.click();
  assert.equal(input.value, '');
  assert.equal(clear.hidden, true);
  assert.equal(win.document.querySelector('#photo-progress').textContent, '');
  assert.equal(win.document.querySelector('#photo-result').textContent, '');
  input.dispatchEvent(new win.Event('change'));
  assert.equal(clear.hidden, false);
  dom.window.close();
});

test('a failed photo job is reported as a processing error', async () => {
  const html = await readFile('public/lexical-senses.html', 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
  const win = dom.window as any;
  Object.defineProperty(win.document.querySelector('#photos'), 'files', { value: [new win.File(['a'], 'lista.jpg', { type: 'image/jpeg' })] });
  win.URL.createObjectURL = () => 'blob:test'; win.URL.revokeObjectURL = () => {};
  win.Image = class { src = ''; naturalWidth = 100; naturalHeight = 100; decode() { return Promise.resolve(); } };
  win.HTMLCanvasElement.prototype.getContext = () => ({ fillRect() {}, drawImage() {} });
  win.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,YQ==';
  win.fetch = async () => ({ ok: true, json: async () => ({ id: 'job', status: 'failed' }) });
  win.eval(await readFile('dist/browser/lexical-senses.js', 'utf8'));
  win.document.querySelector('#recognize-photos').click();
  for (let i = 0; i < 200 && !win.document.querySelector('#photo-result').textContent.includes('lista.jpg'); i++) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.match(win.document.querySelector('#photo-result').textContent, /Nie udało się przetworzyć: lista.jpg/);
  assert.match(win.document.querySelector('#photo-progress').textContent, /Przekazano 0 zdjęć/);
  dom.window.close();
});

test('administration shows status, error and recognized words for photo jobs', async () => {
  const html = await readFile('public/cloze-generation.html', 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
  const win = dom.window as any;
  const dialog = win.document.querySelector('#photo-job-dialog');
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new win.Event('close')); };
  const calls: string[] = [];
  win.fetch = async (path: string) => {
    calls.push(path);
    const body = path.endsWith('/report-overview')
      ? { meanings: { active: 0, errors: 0 }, exercises: { active: 0, errors: 0 }, photos: { active: 0, errors: 1 }, verification: { active: 0, errors: 0 } }
      : path.endsWith('/photo-jobs')
        ? [{ id: 'one', createdAt: '2026-12-17T10:00:00Z', status: 'ready' }, { id: 'two', createdAt: '2026-12-17T10:00:00Z', status: 'failed' }]
        : path.endsWith('/photo/one') ? { items: ['casa'], message: 'Zdjęcie: strona.jpg. Rozpoznano: 1.' }
        : path.endsWith('/photo/two') ? { items: [], message: 'Zdjęcie: inna.jpg. Błąd rozpoznania' }
        : null;
    if (!body) throw new Error(`Nieoczekiwany adres ${path}`);
    return { ok: true, headers: { get: () => 'application/json' }, json: async () => body };
  };
  for (const script of ['administration-view', 'report-info', 'administration-overview', 'photo-jobs']) win.eval(await readFile(`dist/browser/${script}.js`, 'utf8'));
  assert.equal(calls.some(path => path.endsWith('/photo-jobs')), false);
  const panel = win.document.querySelector('[data-report-panel="photo-history"]');
  panel.open = true;
  for (let i = 0; i < 200 && !win.document.querySelector('a[data-photo-job-details="one"]'); i++) await new Promise((resolve) => setTimeout(resolve, 5));
  const text = win.document.querySelector('#photo-jobs').textContent;
  assert.match(text, /one/); assert.doesNotMatch(text, /strona.jpg/); assert.match(text, /Gotowe/); assert.doesNotMatch(text, /casa|Rozpoznane słowa i wyrażenia/); assert.doesNotMatch(text, /Błąd rozpoznania/);
  assert.equal(calls.some(path => path.includes('/photo/')), false);
  const infoDialog = win.document.querySelector('#report-info-dialog');
  infoDialog.showModal = () => { infoDialog.open = true; };
  infoDialog.close = () => { infoDialog.open = false; infoDialog.dispatchEvent(new win.Event('close')); };
  win.document.querySelector('button[data-report-info="photo:one"]').click();
  for (let i = 0; i < 200 && !win.document.querySelector('#report-info-message').textContent.includes('strona.jpg'); i++) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.match(win.document.querySelector('#report-info-message').textContent, /strona.jpg/);
  infoDialog.close();
  win.document.querySelector('button[data-report-info="photo:two"]').click();
  for (let i = 0; i < 200 && !win.document.querySelector('#report-info-message').textContent.includes('Błąd rozpoznania'); i++) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.match(win.document.querySelector('#report-info-message').textContent, /Błąd rozpoznania/);
  infoDialog.close();
  const first = win.document.querySelector('a[data-photo-job-details="one"]');
  assert.equal(first.textContent, 'one'); first.focus(); first.click();
  assert.equal(dialog.open, true);
  for (let i = 0; i < 200 && !win.document.querySelector('#photo-job-dialog-items').textContent.includes('casa'); i++) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.match(win.document.querySelector('#photo-job-dialog-items').textContent, /casa/);
  dialog.close();
  assert.equal(win.document.activeElement, first);
  win.document.querySelector('a[data-photo-job-details="two"]').click();
  for (let i = 0; i < 200 && win.document.querySelector('#photo-job-dialog-empty').textContent.includes('Wczytywanie'); i++) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(win.document.querySelector('#photo-job-dialog-empty').hidden, false);
  dom.window.close();
});

test('background recognition sends image only to OpenAI and later retrieves it by response ID', async () => {
  const oldFetch = globalThis.fetch, oldKey = process.env.OPENAI_API_KEY, oldModel = process.env.OPENAI_MODEL;
  process.env.OPENAI_API_KEY = 'test-key'; process.env.OPENAI_MODEL = 'test-model';
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    if (init?.method === 'POST') return new Response(JSON.stringify({ id: 'resp_test', status: 'queued' }), { status: 200 });
    return new Response(JSON.stringify({ status: 'completed', output_text: JSON.stringify({ items: [{ text: 'casa', language: 'it', uncertain: false, reason: '' }] }) }), { status: 200 });
  };
  try {
    const service = new PhotoRecognitionService();
    const id = await service.start({ image: 'data:image/jpeg;base64,YQ==' });
    assert.equal(id, 'resp_test');
    const body = JSON.parse(String(calls[0].init?.body));
    assert.equal(body.background, true); assert.equal(body.store, false); assert.equal(body.input[0].content[0].type, 'input_image');
    assert.deepEqual(await service.poll(id), [{ text: 'casa', language: 'it', uncertain: false, reason: '' }]);
    assert.match(calls[1].url, /\/resp_test$/); assert.equal(calls[1].init?.body, undefined);
  } finally { globalThis.fetch = oldFetch; if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey; if (oldModel === undefined) delete process.env.OPENAI_MODEL; else process.env.OPENAI_MODEL = oldModel; }
});

test('photo polling respects Retry-After for rate limits and treats quota exhaustion as an error', async () => {
  const { PhotoResponseRetryable } = await import('../src/lexical-senses/photo-recognition.service');
  const oldFetch = globalThis.fetch, oldKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-key';
  try {
    globalThis.fetch = async () => new Response(JSON.stringify({ error: { code: 'rate_limit_exceeded' } }), { status: 429, headers: { 'Retry-After': '60' } });
    const service = new PhotoRecognitionService();
    await assert.rejects(service.poll('response'), (error: unknown) => error instanceof PhotoResponseRetryable && error.retryAfterMs === 60_000);
    globalThis.fetch = async () => new Response(JSON.stringify({ error: { code: 'insufficient_quota' } }), { status: 429 });
    await assert.rejects(service.poll('response'), (error: unknown) => error instanceof Error && !(error instanceof PhotoResponseRetryable));
  } finally { globalThis.fetch = oldFetch; if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey; }
});
