import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { PhotoRecognitionService } from '../src/lexical-senses/photo-recognition.service';

test('photo recognition uses image input and the skill; translation is a separate step', async () => {
  const oldFetch = globalThis.fetch, oldKey = process.env.OPENAI_API_KEY, oldModel = process.env.OPENAI_MODEL;
  const calls: any[] = [];
  process.env.OPENAI_API_KEY = 'test-key'; process.env.OPENAI_MODEL = 'test-model';
  globalThis.fetch = async (_url, init) => {
    calls.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ status: 'completed', output_text: JSON.stringify({ items: [{ text: 'dom', uncertain: true, reason: 'nieczytelne' }] }) }), { status: 200 });
  };
  try {
    const service = new PhotoRecognitionService();
    const result = await service.recognize({ image: 'data:image/jpeg;base64,YQ==' });
    assert.equal(result[0].uncertain, true);
    assert.match(calls[0].instructions, /do not translate/i);
    assert.equal(calls[0].input[0].content[0].type, 'input_image');
    await service.translate({ items: ['dom'] });
    assert.equal(calls[1].input[0].content[0].type, 'input_text');
    assert.throws(() => service.recognize({ image: 'https://example.com/image' }));
  } finally { globalThis.fetch = oldFetch; if (oldKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = oldKey; if (oldModel === undefined) delete process.env.OPENAI_MODEL; else process.env.OPENAI_MODEL = oldModel; }
});

test('photo flow reviews uncertain words, skips existing entries and queues missing entries', async () => {
  const html = await readFile('public/lexical-senses.html', 'utf8');
  const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only' });
  const win = dom.window as any;
  const file = new win.File(['a'], 'lista.jpg', { type: 'image/jpeg' });
  Object.defineProperty(win.document.querySelector('#photos'), 'files', { value: [file, file] });
  win.URL.createObjectURL = () => 'blob:test'; win.URL.revokeObjectURL = () => {};
  win.Image = class { src = ''; naturalWidth = 100; naturalHeight = 100; decode() { return Promise.resolve(); } };
  win.HTMLCanvasElement.prototype.getContext = () => ({ fillRect() {}, drawImage() {} });
  win.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,YQ==';
  const calls: Array<{ path: string; body: any }> = [];
  win.fetch = async (path: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)); calls.push({ path, body });
    let value: unknown;
    if (path.endsWith('recognize-photo')) value = calls.filter((c) => c.path === path).length === 1 ? [{ text: 'dom', uncertain: true, reason: 'Sprawdź' }] : [{ text: 'casa', uncertain: false, reason: '' }];
    else if (path.endsWith('prepare-photo-items')) value = [{ text: 'cane', uncertain: false, reason: '' }, { text: 'casa', uncertain: false, reason: '' }];
    else if (path.endsWith('/check')) value = { checkId: 'check', items: body.items.map((item: string) => ({ input: item, existing: item === 'casa' ? [{}] : [] })) };
    else value = { id: 'job' };
    return { ok: true, json: async () => value };
  };
  win.eval(await readFile('dist/browser/lexical-senses.js', 'utf8'));
  win.document.querySelector('#recognize-photos').click();
  const wait = async (fn: () => boolean) => { for (let i = 0; i < 200 && !fn(); i++) await new Promise((resolve) => setTimeout(resolve, 5)); assert.ok(fn()); };
  await wait(() => !win.document.querySelector('#photo-review').hidden);
  win.document.querySelector('#photo-review input').value = 'pies';
  win.document.querySelector('#photo-review button').click();
  await wait(() => calls.some((c) => c.path.endsWith('generation-jobs')));
  assert.deepEqual(calls.find((c) => c.path.endsWith('prepare-photo-items'))!.body.items, ['pies', 'casa']);
  assert.deepEqual(calls.find((c) => c.path.endsWith('generation-jobs'))!.body.items, ['cane']);
  assert.equal(calls.filter((c) => c.path.endsWith('recognize-photo')).length, 2);
  dom.window.close();
});
