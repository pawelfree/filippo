import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';

function sentenceText(document: Document) {
  const solution = document.getElementById('cloze-solution')!.cloneNode(true) as HTMLElement;
  solution.querySelectorAll('.cloze-meaning-tooltip').forEach((tooltip) => tooltip.remove());
  return solution.textContent;
}

test('copy buttons are available only when the solution is displayed', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    const card = { position: 0, lexicalItem: 'dare una mano', meaningPl: 'ukryta podpowiedź', glossesPl: ['pomóc', '<b>wsparcie</b>'], exercise: { sentence_pl: 'Przykład.', answer_keys: { a: { fragments: { g1: 'una', g2: 'mano', g3: 'mia' } } }, prompt: [{ text: 'È ' }, { gap_id: 'g1' }, { gap_id: 'g2' }, { text: ' per ' }, { gap_id: 'g3' }, { text: '.' }] } };
    (window as any).fetch = async (path: string, options?: RequestInit) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 0, newCount: 1 } : path === '/api/cloze/assignments' && !options?.method ? [] : { id: 's', status: 'ready', failures: {}, current: card, finished: false } });
    const copied: string[] = [];
    Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { writeText: async (value: string) => { copied.push(value); } } });
    window.eval(script);
    (window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const word = window.document.getElementById('cloze-copy-word') as HTMLButtonElement;
    const sentence = window.document.getElementById('cloze-copy-sentence') as HTMLButtonElement;
    const fill = (values: string[]) => [...window.document.querySelectorAll<HTMLInputElement>('#cloze-prompt input')].forEach((input, i) => { input.value = values[i]; input.dispatchEvent(new window.Event('input', { bubbles: true })); });
    const submit = () => (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(word.hidden, true);
    assert.equal(window.document.getElementById('cloze-feedback')!.hidden, true);
    fill(['una mano', '']); assert.equal(word.hidden, true);
    fill(['una mano', 'tue']); assert.equal(word.hidden, true);
    assert.equal(sentence.hidden, true);
    assert.equal(word.getAttribute('aria-label'), 'Kopiuj słowo / wyrażenie');
    assert.equal(sentence.getAttribute('aria-label'), 'Kopiuj włoskie zdanie');
    assert.equal(word.previousElementSibling?.id, 'cloze-prompt');
    assert.equal(sentence.parentElement?.id, 'cloze-prompt');
    submit(); assert.equal(word.hidden, true);
    submit();
    fill(['una mano', 'mia']);
    assert.equal(word.hidden, true); assert.equal(sentence.hidden, true);
    submit();
    assert.equal(word.hidden, false);
    assert.equal(word.parentElement?.id, 'cloze-solution');
    assert.equal(window.document.getElementById('cloze-feedback')!.hidden, false);
    assert.equal(window.document.getElementById('cloze-polish-equivalents')!.textContent, 'pomóc, <b>wsparcie</b>');
    assert.equal(window.document.querySelector('#cloze-polish-equivalents b'), null);
    assert.equal(word.nextSibling?.textContent, 'dare una mano – ukryta podpowiedź');
    word.click(); await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(copied.at(-1), 'dare una mano');
    word.focus();
    const enter = new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    word.dispatchEvent(enter);
    assert.equal(enter.defaultPrevented, false);
    assert.equal(window.localStorage.getItem('filippo.cloze.pending'), null);
    sentence.click(); await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(copied.at(-1), 'È una mano per mia.');
    assert.match(window.document.getElementById('cloze-copy-status')!.textContent!, /Skopiowano/);
    Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('denied'); } } });
    word.click(); await new Promise((resolve) => setTimeout(resolve, 0));
    assert.match(window.document.getElementById('cloze-copy-status')!.textContent!, /Nie udało się skopiować/);
    Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: undefined });
    word.click(); await new Promise((resolve) => setTimeout(resolve, 0));
    assert.match(window.document.getElementById('cloze-copy-status')!.textContent!, /Nie udało się skopiować/);
  } finally { dom.window.close(); }
});

test('study options open the selection form without reopening or changing the saved session', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  for (const pending of [false, true]) {
    const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?view=options', runScripts: 'outside-only' });
    try {
      const saved = { assignmentId: 'old', position: 0, responses: { word: 'tre' }, mistakes: 0, stage: 'typing' };
      dom.window.localStorage.setItem('filippo.cloze.assignment', 'old');
      dom.window.localStorage.setItem('filippo.cloze.draft', JSON.stringify(saved));
      if (pending) dom.window.localStorage.setItem('filippo.cloze.pending', JSON.stringify({ assignmentId: 'old', eventId: randomUUID(), position: 0 }));
      const calls: string[] = [];
      (dom.window as any).fetch = async (path: string, options?: RequestInit) => {
        calls.push(`${options?.method || 'GET'} ${path}`);
        if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 1, newCount: 3 }) };
        if (path === '/api/today') return { ok: true, json: async () => ({ activeAssignment: null }) };
        return { ok: true, json: async () => [] };
      };
      dom.window.eval(script);
      await new Promise((resolve) => setTimeout(resolve, 0));
      assert.equal(dom.window.document.getElementById('cloze-start')!.hidden, false);
      assert.equal(dom.window.document.getElementById('cloze-exercise-panel')!.hidden, true);
      assert.equal(dom.window.document.title, 'Filippo · Opcje nauki');
      assert.equal(dom.window.document.getElementById('cloze-start-heading')!.textContent, 'Wybierz naukę');
      assert.equal(dom.window.localStorage.getItem('filippo.cloze.assignment'), 'old');
      assert.deepEqual(JSON.parse(dom.window.localStorage.getItem('filippo.cloze.draft')!), saved);
      assert.equal(calls.some((call) => call.startsWith('POST ')), false);
      assert.equal((dom.window.document.getElementById('cloze-start-submit') as HTMLButtonElement).disabled, pending);
      if (pending) assert.match(dom.window.document.getElementById('cloze-error')!.textContent!, /oczekuj.*odpowiedź/i);
    } finally { dom.window.close(); }
  }
});

test('study options start the selected new session while preserving the previous draft', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?view=options', runScripts: 'outside-only' });
  try {
    const saved = { assignmentId: 'old', position: 0, responses: { word: 'tre' }, mistakes: 0, stage: 'typing' };
    dom.window.localStorage.setItem('filippo.cloze.assignment', 'old');
    dom.window.localStorage.setItem('filippo.cloze.draft', JSON.stringify(saved));
    const posts: unknown[] = [];
    (dom.window as any).fetch = async (path: string, options?: RequestInit) => {
      if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 1, newCount: 3 }) };
      if (path === '/api/today') return { ok: true, json: async () => ({ activeAssignment: { id: 'old', status: 'ready' } }) };
      if (options?.method === 'POST') { posts.push(JSON.parse(String(options.body))); return { ok: true, json: async () => ({ id: 'new', status: 'ready', requestedCount: 1, completedCount: 1, missingCount: 0, failures: {}, current: null, finished: true }) }; }
      return { ok: true, json: async () => [] };
    };
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    (dom.window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(posts, [{ mode: 'new' }]);
    assert.equal(dom.window.localStorage.getItem('filippo.cloze.assignment'), 'new');
    assert.deepEqual(JSON.parse(dom.window.localStorage.getItem('filippo.cloze.draft.old')!), saved);
    assert.equal(dom.window.document.title, 'Filippo · Nauka cloze');
  } finally { dom.window.close(); }
});

test('study options prevent a second session while preparation is running', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?view=options', runScripts: 'outside-only' });
  try {
    let posts = 0;
    (dom.window as any).fetch = async (path: string, options?: RequestInit) => {
      if (options?.method === 'POST') posts++;
      if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 1, newCount: 3 }) };
      if (path === '/api/today') return { ok: true, json: async () => ({ activeAssignment: { id: 'old', status: 'running' } }) };
      return { ok: true, json: async () => [] };
    };
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal((dom.window.document.getElementById('cloze-start-submit') as HTMLButtonElement).disabled, true);
    (dom.window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(posts, 0);
    assert.match(dom.window.document.getElementById('cloze-status')!.textContent!, /Przygotowywanie ćwiczenia trwa/);
  } finally { dom.window.close(); }
});

test('study options stay blocked when the session state cannot be checked', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?view=options', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async (path: string) => {
      if (path === '/api/today') throw new Error('offline');
      return { ok: true, json: async () => ({ dueCount: 0, newCount: 3 }) };
    };
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal((dom.window.document.getElementById('cloze-start-submit') as HTMLButtonElement).disabled, true);
    assert.match(dom.window.document.getElementById('cloze-error')!.textContent!, /Nie udało się sprawdzić stanu/);
  } finally { dom.window.close(); }
});

test('legacy and foreign pending answers are preserved and never sent to a different session', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  for (const originalSession of [undefined, 'other']) {
    const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?resume=active', runScripts: 'outside-only' });
    try {
      const saved = { eventId: randomUUID(), position: 0, responses: { word: 'x' }, ...(originalSession ? { assignmentId: originalSession } : {}) };
      dom.window.localStorage.setItem('filippo.cloze.pending', JSON.stringify(saved));
      let posts = 0;
      (dom.window as any).fetch = async (path: string, options?: RequestInit) => {
        if (options?.method === 'POST') posts++;
        if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 1, newCount: 0 }) };
        return { ok: true, json: async () => [] };
      };
      dom.window.eval(script);
      await new Promise((resolve) => setTimeout(resolve, 0));
      assert.equal(posts, 0);
      assert.deepEqual(JSON.parse(dom.window.localStorage.getItem('filippo.cloze.pending')!), saved);
      assert.equal(dom.window.document.getElementById('cloze-discard-pending')!.hidden, false);
      assert.match(dom.window.document.getElementById('cloze-error')!.textContent!, /Zachowano oczekującą odpowiedź/);
    } finally { dom.window.close(); }
  }
});

test('switching sessions preserves the old local draft', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?resume=new', runScripts: 'outside-only' });
  try {
    const old = { assignmentId: 'old', position: 0, responses: { word: 'tre' }, mistakes: 1, stage: 'typing' };
    dom.window.localStorage.setItem('filippo.cloze.assignment', 'old');
    dom.window.localStorage.setItem('filippo.cloze.draft', JSON.stringify(old));
    const current = { position: 0, kind: 'new', exercise: { sentence_pl: 'Przerwa.', answer_keys: { a: { fragments: { word: 'tregua' } } }, prompt: [{ gap_id: 'word' }] } };
    (dom.window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview'
      ? { dueCount: 0, newCount: 1 }
      : path === '/api/cloze/assignments' ? [] : { id: 'new', status: 'ready', requestedCount: 1, completedCount: 0, failures: {}, current, finished: false } });
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(JSON.parse(dom.window.localStorage.getItem('filippo.cloze.draft.old')!), old);
    assert.equal(dom.window.localStorage.getItem('filippo.cloze.assignment'), 'new');
  } finally { dom.window.close(); }
});

test('review shortcut starts only when there is no saved session', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  for (const saved of [false, true]) {
    const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?start=review', runScripts: 'outside-only' });
    try {
      const posts: unknown[] = [];
      if (saved) { dom.window.localStorage.setItem('filippo.cloze.assignment', 'existing'); dom.window.localStorage.setItem('filippo.cloze.mode', 'review'); }
      (dom.window as any).fetch = async (path: string, options?: RequestInit) => {
        if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 1, newCount: 0 }) };
        if (path === '/api/today') return { ok: true, json: async () => ({ activeAssignment: null }) };
        if (options?.method === 'POST') posts.push(JSON.parse(String(options.body)));
        if (path === '/api/cloze/assignments' && !options?.method) return { ok: true, json: async () => [] };
        return { ok: true, json: async () => ({ id: 'existing', status: 'ready', requestedCount: 1, completedCount: 0, failures: {}, current: null, finished: !saved }) };
      };
      dom.window.eval(script);
      await new Promise((resolve) => setTimeout(resolve, 0));
      assert.equal(posts.length, saved ? 0 : 1);
      if (!saved) assert.deepEqual(posts[0], { mode: 'review' });
      assert.equal(dom.window.location.search, '');
    } finally { dom.window.close(); }
  }
});

test('review shortcut starts after a locally saved session has finished', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?start=review', runScripts: 'outside-only' });
  try {
    dom.window.localStorage.setItem('filippo.cloze.assignment', 'finished');
    const posts: unknown[] = [];
    (dom.window as any).fetch = async (path: string, options?: RequestInit) => {
      if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 1, newCount: 0 }) };
      if (path === '/api/today') return { ok: true, json: async () => ({ activeAssignment: null }) };
      if (path === '/api/cloze/assignments' && options?.method === 'POST') posts.push(JSON.parse(String(options.body)));
      if (path === '/api/cloze/assignments' && !options?.method) return { ok: true, json: async () => [] };
      return { ok: true, json: async () => ({ id: 'finished', status: 'ready', requestedCount: 1, completedCount: 1, missingCount: 0, failures: {}, current: null, finished: true }) };
    };
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(posts, [{ mode: 'review' }]);
  } finally { dom.window.close(); }
});

test('a previously assigned exercise offers four FSRS ratings and confirms with Enter', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
    const card = { kind: 'due', position: 0, exercise: { sentence_pl: 'Dom.', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } };
    const started = { id: 's', status: 'ready', requestedCount: 1, completedCount: 0, failures: {}, current: card, finished: false };
    const sent: any[] = [];
    (window as any).fetch = async (path: string, options?: RequestInit) => ({ ok: true, json: async () => {
      if (path === '/api/study/overview') return { dueCount: 1, newCount: 0 };
      if (path === '/api/cloze/assignments' && !options?.method) return [];
      if (path.endsWith('/answers')) { sent.push(JSON.parse(String(options?.body))); return { ...started, current: null, finished: true }; }
      return started;
    } });
    window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    (window.document.getElementById('cloze-review-start') as HTMLButtonElement).click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
    for (const value of ['ca', 'cax', 'ca', 'casa']) { input.value = value; input.dispatchEvent(new window.Event('input', { bubbles: true })); }
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    const visible = [...window.document.querySelectorAll<HTMLButtonElement>('#cloze-ratings button')].filter((button) => !button.hidden);
    assert.deepEqual(visible.map((button) => button.textContent), ['Again', 'Hard', 'Good', 'Easy']);
    assert.equal(window.document.querySelector('#cloze-ratings [data-rating="3"]')!.getAttribute('aria-pressed'), 'true');
    window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(sent[0].rating, 3);
  } finally { dom.window.close(); }
});

test('accent buttons insert into the focused gap, preserve grading and hide during rating', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
    window.localStorage.setItem('filippo.cloze.assignment', 'accent');
    const card = { exercise: { sentence_pl: 'Kawa.', answer_keys: { a: { fragments: { g: 'caffè' } } }, prompt: [{ gap_id: 'g' }] } };
    (window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 0, newCount: 1 } : { id: 'accent', status: 'ready', failures: {}, current: card, finished: false } });
    window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
    const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
    assert.equal(input.getAttribute('autocapitalize'), 'none');
    assert.equal(input.getAttribute('autocorrect'), 'off');
    input.focus(); input.value = 'caff'; input.dispatchEvent(new window.Event('input', { bubbles: true }));
    const panel = window.document.getElementById('cloze-accents-panel') as HTMLDetailsElement;
    assert.equal(panel.open, false);
    panel.querySelector<HTMLElement>('summary')!.click();
    assert.equal(panel.open, true);
    const button = window.document.querySelector<HTMLButtonElement>('[data-accent="è"]')!;
    button.focus(); button.click();
    assert.equal(input.value, 'caffè');
    assert.equal(window.document.activeElement, input);
    assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.draft')!).mistakes, 0);
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(window.document.getElementById('cloze-rating'), null);
    assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.pending')!).rating, 4);
    assert.equal(window.document.getElementById('cloze-feedback')!.hidden, true);
  } finally { dom.window.close(); }
});

test('macOS accent replacement and composition insert accented letters without recording a mistake', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  for (const mode of ['replacement', 'composition', 'insert-text', 'wrong-accent', 'prior-error']) {
    const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
    try {
      const { window } = dom;
      Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
      const composition = mode === 'composition';
      window.localStorage.setItem('filippo.cloze.assignment', 'accent-keyboard');
      const card = { exercise: { sentence_pl: 'Kawa.', answer_keys: { a: { fragments: { g: 'caffè' } } }, prompt: [{ gap_id: 'g' }] } };
      (window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 0, newCount: 1 } : { id: 'accent-keyboard', status: 'ready', failures: {}, current: card, finished: false } });
      window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
      const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
      input.focus(); input.value = 'caff'; input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'caff' }));
      if (mode === 'prior-error') {
        input.value = 'caffx'; input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'x' }));
        input.value = 'caff'; input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }));
      }
      if (composition) input.dispatchEvent(new window.CompositionEvent('compositionstart', { bubbles: true }));
      input.value = 'caffe'; input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: composition ? 'insertCompositionText' : 'insertText', data: 'e', isComposing: composition }));
      input.setSelectionRange(4, 5);
      const selected = mode === 'wrong-accent' ? 'é' : 'è';
      const before = new window.InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: composition ? 'insertCompositionText' : mode === 'insert-text' ? 'insertText' : 'insertReplacementText', data: selected, isComposing: composition });
      assert.equal(input.dispatchEvent(before), true, 'accent selection is not prevented');
      input.value = `caff${selected}`; input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: composition ? 'insertCompositionText' : 'insertReplacementText', data: selected, isComposing: composition }));
      if (composition) input.dispatchEvent(new window.CompositionEvent('compositionend', { bubbles: true, data: selected }));
      if (mode === 'wrong-accent') {
        assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.draft')!).mistakes, 1);
        input.value = 'caff'; input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }));
        input.value = 'caffè'; input.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'è' }));
      }
      assert.equal(input.value, 'caffè');
      assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.draft')!).mistakes, mode === 'wrong-accent' || mode === 'prior-error' ? 1 : 0);
      (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
      if (mode === 'wrong-accent' || mode === 'prior-error') assert.equal(window.document.querySelector('#cloze-ratings [aria-pressed="true"]')!.getAttribute('data-rating'), '3');
      else assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.pending')!).rating, 4);
    } finally { dom.window.close(); }
  }
});

test('cloze counts incorrect runs and lets the learner confirm the proposed FSRS rating', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
    const card = { position: 0, exercise: { sentence_pl: 'Dom.', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } };
    const started = { id: 's', status: 'ready', requestedCount: 1, completedCount: 0, failures: {}, current: card, finished: false };
    const sent: any[] = [];
    (window as any).fetch = async (path: string, options?: RequestInit) => ({ ok: true, json: async () => {
      if (path === '/api/study/overview') return { dueCount: 0, newCount: 1 };
      if (path === '/api/cloze/assignments' && !options?.method) return [];
      if (path.endsWith('/answers')) { sent.push(JSON.parse(String(options?.body))); return { ...started, current: null, finished: true }; }
      return started;
    } });
    window.eval(script);
    (window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
    const enter = (value: string) => { input.value = value; input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    enter('x'); enter(''); enter('c'); enter('ca'); enter('cax'); enter('caxa');
    assert.equal(window.document.querySelectorAll('.cloze-wrong').length, 2);
    enter('ca'); enter('cas'); enter('casx'); enter('cas'); enter('casa');
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(window.document.querySelector('#cloze-ratings [data-rating="2"]')!.getAttribute('aria-pressed'), 'true');
    assert.equal(sent.length, 0);
    window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(sent[0].rating, 2);
  } finally { dom.window.close(); }
});

test('cloze keeps nonadjacent gaps separate and rejects an incorrect answer', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    const card = { position: 0, meaningPl: 'pomoc <b>udzielana komuś</b>', exercise: { sentence_pl: 'Przykład.', answer_keys: { a: { fragments: { g1: 'una', g2: 'mano', g3: 'mia' } } }, prompt: [{ gap_id: 'g1' }, { gap_id: 'g2' }, { text: ' sono ' }, { gap_id: 'g3' }] } };
    (window as any).fetch = async (path: string, options?: RequestInit) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 0, newCount: 1 } : path === '/api/cloze/assignments' && !options?.method ? [] : { id: 's', status: 'ready', requestedCount: 1, completedCount: 0, failures: {}, current: card, finished: false } });
    window.eval(script);
    (window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const inputs = [...window.document.querySelectorAll<HTMLInputElement>('#cloze-prompt input')];
    assert.equal(inputs.length, 2);
    assert.equal(window.document.querySelectorAll('#cloze-solution [role="tooltip"]').length, 0);
    inputs[0].value = 'una mano'; inputs[1].value = 'tue';
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    const correction = [...window.document.querySelectorAll<HTMLInputElement>('#cloze-prompt input')];
    assert.deepEqual([...window.document.querySelectorAll('.cloze-expected')].map((node) => node.textContent), ['una mano', 'mia']);
    correction[0].value = 'una mano'; correction[1].value = 'mia';
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(window.document.getElementById('cloze-rating'), null);
    assert.equal(sentenceText(window.document), 'una mano mia – pomoc <b>udzielana komuś</b>');
    assert.equal(window.document.getElementById('cloze-polish-equivalents')!.textContent, 'Brak zapisanych odpowiedników.');
    assert.equal(window.document.querySelector('#cloze-solution b'), null);
    assert.equal(window.document.querySelector('#cloze-solution [role="tooltip"]'), null);
  } finally { dom.window.close(); }
});

test('cloze start separates reviews from new meanings', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = ((await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'))).replaceAll("window.location.href = '/'", "window.__navigationTarget = '/'");
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const posts: any[] = [];
    (dom.window as any).fetch = async (path: string, options?: RequestInit) => {
      if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 1, newCount: 2 }) };
      if (path === '/api/cloze/assignments' && options?.method === 'POST') {
        posts.push(JSON.parse(String(options.body)));
        return { ok: true, json: async () => ({ id: `session-${posts.length}`, status: 'ready', requestedCount: 1, completedCount: 0, failures: {}, current: null, finished: true }) };
      }
      return { ok: true, json: async () => [] };
    };
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(dom.window.document.getElementById('cloze-overview-due')!.textContent, '1');

    (dom.window.document.getElementById('cloze-review-start') as HTMLButtonElement).click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(posts[0], { mode: 'review' });
    (dom.window.document.getElementById('cloze-new') as HTMLButtonElement).click();
    (dom.window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(posts[1], { mode: 'new' });
  } finally { dom.window.close(); }
});

test('cloze selection shows the next review time when new meanings are available', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async () => ({ ok: true, json: async () => ({ dueCount: 0, newCount: 13, nextDueAt: '2026-12-10T12:42:00.000Z' }) });
    dom.window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
    assert.match(dom.window.document.getElementById('cloze-overview-note')!.textContent!, /Następna powtórka/);
    assert.equal((dom.window.document.getElementById('cloze-start-submit') as HTMLButtonElement).disabled, false);
  } finally { dom.window.close(); }
});

test('cloze joins adjacent gaps and saves the single complete answer', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
    const submitted: any[] = [];
    const card = { position: 0, exerciseId: 'ex-1', exercise: { sentence_pl: 'Deszcz dał nam wytchnienie.', answer_keys: { a: { fragments: { g1: 'una', g2: 'tregua' } } }, prompt: [{ text: 'La pioggia ha dato ' }, { gap_id: 'g1' }, { text: ' ' }, { gap_id: 'g2' }, { text: '.' }] } };
    let answered = false;
    (window as any).fetch = async (_path: string, options?: RequestInit) => {
      if (_path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 0, newCount: answered ? 0 : 1 }) };
      if (_path === '/api/cloze/overview') return { ok: false, status: 404, json: async () => ({ message: 'Nie znaleziono zasobu.' }) };
      if (_path === '/api/cloze/assignments' && !options?.method) return { ok: true, json: async () => [] };
      if (options?.method === 'POST' && _path.endsWith('/answers')) {
        answered = true;
        submitted.push(JSON.parse(String(options.body)));
        return { ok: true, json: async () => ({ id: 'session-1', status: 'ready', requestedCount: 1, completedCount: 1, failures: {}, current: null, finished: true, accepted: { correct: true, rating: 4, sentence: 'La pioggia ha dato una tregua.', exercise: card.exercise } }) };
      }
      if (answered) return { ok: true, json: async () => ({ id: 'session-1', status: 'ready', requestedCount: 1, completedCount: 1, failures: {}, current: null, finished: true }) };
      return { ok: true, json: async () => ({ id: 'session-1', status: 'ready', requestedCount: 1, completedCount: 0, failures: {}, current: card, finished: false }) };
    };
    window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(window.document.getElementById('cloze-overview-new')!.textContent, '1');
    const form = window.document.getElementById('cloze-start-form') as HTMLFormElement;
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(window.document.getElementById('cloze-polish')!.textContent, 'Deszcz dał nam wytchnienie.');
    const inputs = [...window.document.querySelectorAll<HTMLInputElement>('#cloze-prompt input')];
    assert.equal(inputs.length, 1);
    inputs[0].value = 'una tregua';
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(submitted.length, 1);
    assert.deepEqual(submitted[0].responses, { g1: 'una', g2: 'tregua' });
    assert.equal(submitted[0].rating, 4);
    assert.equal(window.document.getElementById('cloze-card')!.hidden, true);
    assert.equal(window.document.getElementById('cloze-progress')!.textContent, 'Nauka zakończona');
  } finally { dom.window.close(); }
});

test('missing saved cloze session returns to the start form', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    window.localStorage.setItem('filippo.cloze.assignment', 'deleted-session');
    (window as any).fetch = async (path: string) => path === '/api/study/overview'
      ? { ok: true, json: async () => ({ dueCount: 0, newCount: 1 }) }
      : path === '/api/cloze/assignments'
      ? { ok: true, json: async () => [] }
      : { ok: false, status: 404, json: async () => ({ message: 'Nie znaleziono sesji cloze.' }) };
    window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(window.document.getElementById('cloze-start')!.hidden, false);
    assert.equal(window.document.getElementById('cloze-exercise-panel')!.hidden, true);
    assert.equal(window.localStorage.getItem('filippo.cloze.assignment'), null);
    assert.match(window.document.getElementById('cloze-status')!.textContent!, /Rozpocznij naukę ponownie/);
  } finally { dom.window.close(); }
});

test('wrong answer shows the solution and Again before the next meaning', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
    const first = { position: 0, exercise: { sentence_pl: 'Krótka przerwa.', answer_keys: { a: { fragments: { word: 'tregua' } } }, prompt: [{ text: 'La ' }, { gap_id: 'word' }, { text: ' è breve.' }] } };
    const second = { position: 1, exercise: { sentence_pl: 'Długi dzień.', prompt: [{ text: 'Il ' }, { gap_id: 'word' }, { text: ' è lungo.' }] } };
    const started = { id: 'session-2', status: 'ready', requestedCount: 2, completedCount: 0, generation: { processed: 2, total: 2 }, failures: {}, current: first, finished: false };
    const advanced = { ...started, completedCount: 1, current: second };
    let answered = false; let submitted: any;
    (window as any).fetch = async (path: string, options?: RequestInit) => {
      if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 1, newCount: 1 }) };
      if (path === '/api/cloze/assignments' && !options?.method) return { ok: true, json: async () => [] };
      if (path.endsWith('/answers')) {
        submitted = JSON.parse(String(options?.body));
        answered = true;
        return { ok: true, json: async () => ({ ...advanced, accepted: { correct: false, rating: 1, sentence: 'La tregua è breve.', exercise: first.exercise } }) };
      }
      return { ok: true, json: async () => answered ? advanced : started };
    };
    for (const file of ['lexical-senses.css', 'cloze.css']) { const style = window.document.createElement('style'); style.textContent = await readFile(join(process.cwd(), 'dist/browser', file), 'utf8'); window.document.head.append(style); }
    window.eval(script);
    (window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    (window.document.querySelector('#cloze-prompt input') as HTMLInputElement).value = 'errore';
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(window.document.getElementById('cloze-polish')!.textContent, 'Krótka przerwa.');
    assert.equal((window.document.querySelector('#cloze-prompt input') as HTMLInputElement).value, '');
    assert.equal(window.document.querySelector('.cloze-expected')!.textContent, 'tregua');
    assert.equal(window.document.getElementById('cloze-feedback')!.hidden, true);
    assert.equal(answered, false);
    const rewrite = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
    const overlay = rewrite.nextElementSibling as HTMLElement;
    assert.equal(window.getComputedStyle(rewrite).textAlign, 'left');
    assert.equal(window.getComputedStyle(overlay).justifyContent, 'flex-start');
    assert.equal(parseFloat(window.getComputedStyle(overlay).paddingLeft), parseFloat(window.getComputedStyle(rewrite).paddingLeft) + parseFloat(window.getComputedStyle(rewrite).borderLeftWidth));
    assert.equal(rewrite.selectionStart, 0);
    rewrite.value = 'tre'; rewrite.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.equal(rewrite.selectionStart, 3);
    assert.equal(overlay.querySelector('.cloze-expected')!.textContent, 'gua');
    assert.equal(overlay.textContent, 'tregua');
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(window.document.getElementById('cloze-feedback')!.hidden, true);
    const midDraft = window.localStorage.getItem('filippo.cloze.draft')!;
    const midResume = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
    try {
      midResume.window.localStorage.setItem('filippo.cloze.assignment', 'session-2'); midResume.window.localStorage.setItem('filippo.cloze.draft', midDraft);
      (midResume.window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 1, newCount: 1 } : started });
      midResume.window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
      assert.equal(midResume.window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!.value, 'tre');
      assert.equal(midResume.window.document.querySelector('.cloze-expected')!.textContent, 'gua');
    } finally { midResume.window.close(); }
    rewrite.value = 'tregua'; rewrite.dispatchEvent(new window.Event('input', { bubbles: true }));
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(sentenceText(window.document), 'tregua – Brak polskiego wyjaśnienia tego znaczenia.');
    assert.equal(window.document.getElementById('cloze-rating'), null);
    assert.deepEqual([...window.document.querySelectorAll<HTMLButtonElement>('#cloze-ratings button')].filter((button) => !button.hidden).map((button) => button.textContent), ['Again']);
    assert.equal(window.document.getElementById('cloze-progress')!.textContent, 'Ćwiczenie');
    const resume = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
    try {
      resume.window.localStorage.setItem('filippo.cloze.assignment', 'session-2');
      resume.window.localStorage.setItem('filippo.cloze.draft', window.localStorage.getItem('filippo.cloze.draft')!);
      (resume.window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/cloze/assignments' ? [] : path === '/api/study/overview' ? { dueCount: 1, newCount: 1 } : started });
      resume.window.eval(script);
      await new Promise((resolve) => setTimeout(resolve, 0));
      assert.equal(resume.window.document.getElementById('cloze-polish')!.textContent, 'Krótka przerwa.');
      assert.equal(sentenceText(resume.window.document), 'tregua – Brak polskiego wyjaśnienia tego znaczenia.');
    } finally { resume.window.close(); }
    (window.document.querySelector('[data-rating="1"]') as HTMLButtonElement).click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(submitted.responses, { word: 'errore' });
    assert.equal(submitted.rating, 1);
    assert.equal(window.document.getElementById('cloze-polish')!.textContent, 'Długi dzień.');
    assert.equal(window.document.getElementById('cloze-feedback')!.hidden, true);
    assert.equal(window.document.getElementById('cloze-progress')!.textContent, 'Ćwiczenie');
  } finally { dom.window.close(); }
});

test('queued cloze session shows generation progress separately from study progress', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    const running = { id: 'session-1', status: 'running', requestedCount: 5, completedCount: 0, generation: { processed: 2, total: 5 }, failures: {}, current: null, finished: false };
    (window as any).fetch = async (path: string, options?: RequestInit) => {
      if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 2, newCount: 3 }) };
      return { ok: true, json: async () => path === '/api/cloze/assignments' && !options?.method ? [{ ...running, createdAt: '2026-11-03T10:00:00.000Z' }] : running };
    };
    window.eval(script);
    (window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(window.document.getElementById('cloze-progress')!.textContent, 'Przygotowywanie ćwiczeń…');
    assert.equal(window.document.getElementById('cloze-generation')!.textContent, '2 z 5 znaczeń wymagających ćwiczeń');
    assert.equal((window.document.getElementById('cloze-new') as HTMLButtonElement).disabled, true);
    assert.equal(window.document.getElementById('cloze-new')!.textContent, 'Poczekaj');
    assert.equal(window.document.getElementById("cloze-history"), null);
    assert.equal(window.document.getElementById("cloze-overview-due")!.textContent, "2");

  } finally { dom.window.close(); }
});

test('generation failure is shown once per meaning and offers a retry', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    let retried = 0;
    const failure = { id: 'session-failed', status: 'failed', requestedCount: 10, completedCount: 0, missingCount: 1, generation: { processed: 1, total: 5 }, failures: Object.fromEntries([1, 2, 3, 4].map((position) => [`sense:1:${position}`, 'Nie udało się połączyć z OpenAI.'])), failureLabels: { sense: 'pagnotta — utrzymanie' }, current: null, finished: true };
    (dom.window as any).fetch = async (path: string, options?: RequestInit) => {
      if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 0, newCount: 1 }) };
      if (path === '/api/cloze/assignments' && !options?.method) return { ok: true, json: async () => [{ ...failure, createdAt: '2026-11-03T10:00:00.000Z' }] };
      if (path.endsWith('/retry-generation')) {
        retried += 1;
        return { ok: true, json: async () => ({ ...failure, status: 'queued', missingCount: 1, generation: { processed: 0, total: 1 }, failures: {}, finished: false }) };
      }
      return { ok: true, json: async () => failure };
    };
    dom.window.eval(script);
    (dom.window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(dom.window.document.querySelectorAll('#cloze-failures li').length, 1);
    assert.equal(dom.window.document.getElementById('cloze-failures')!.textContent!.includes('sense:1:1'), false);
    assert.match(dom.window.document.getElementById('cloze-failures')!.textContent!, /pagnotta — utrzymanie/);
    assert.doesNotMatch(dom.window.document.getElementById('cloze-failures')!.textContent!, /Znaczenie 1/);
    assert.equal(dom.window.document.getElementById('cloze-progress')!.textContent, 'Przygotowywanie przerwane');
    assert.equal(dom.window.document.getElementById('cloze-generation')!.textContent, '');
    const retryButton = dom.window.document.getElementById('cloze-generation-retry') as HTMLButtonElement;
    assert.equal(retryButton.hidden, false);
    retryButton.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(retried, 1);
    assert.equal((dom.window.document.getElementById('cloze-new') as HTMLButtonElement).disabled, true);
    assert.equal(dom.window.document.getElementById('cloze-new')!.textContent, 'Poczekaj');
  } finally { dom.window.close(); }
});

test('failed study overview shows an error instead of empty cloze counters', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    (dom.window as any).fetch = async (path: string) => path === '/api/study/overview'
      ? { ok: false, status: 503, json: async () => ({ message: 'Serwer niedostępny.' }) }
      : { ok: true, json: async () => [] };
    dom.window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(dom.window.document.getElementById('cloze-overview-due')!.textContent, 'Błąd');

    assert.match(dom.window.document.getElementById('cloze-overview-note')!.textContent!, /Nie udało się pobrać liczników/);
  } finally { dom.window.close(); }
});

test('learning continues with the next FSRS exercise after an answer', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
    let creates = 0;
    const card = (id: string, word: string) => ({ id, status: 'ready', requestedCount: 1, completedCount: 0, missingCount: 0, failures: {}, finished: false, current: { position: 0, kind: 'due', exercise: { sentence_pl: word, answer_keys: { a: { fragments: { g: word } } }, prompt: [{ gap_id: 'g' }] } } });
    (window as any).fetch = async (path: string, options?: RequestInit) => ({ ok: true, json: async () => {
      if (path === '/api/study/overview') return { dueCount: 1, newCount: 0, nextDueAt: null };
      if (path === '/api/cloze/assignments' && options?.method === 'POST') { creates++; return creates === 1 ? card('one', 'casa') : card('two', 'gatto'); }
      if (path.endsWith('/answers')) return { ...card('one', 'casa'), current: null, finished: true, completedCount: 1 };
      return [];
    } });
    window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    (window.document.getElementById('cloze-review-start') as HTMLButtonElement).click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(window.document.activeElement, window.document.querySelector('#cloze-prompt input'), 'the first answer field should receive focus');
    (window.document.querySelector('#cloze-prompt input') as HTMLInputElement).value = 'casa';
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    (window.document.querySelector('[data-rating="4"]') as HTMLButtonElement).click();
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(creates, 2);
    assert.equal(window.document.getElementById('cloze-polish')!.textContent, 'gatto');
    assert.equal(window.document.activeElement, window.document.querySelector('#cloze-prompt input'), 'the next answer field should receive focus');
  } finally { dom.window.close(); }
});

test('answer response displays its next exercise without a second assignment request', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
    let creates = 0, submitted: any;
    const card = (id: string, word: string) => ({ id, status: 'ready', failures: {}, finished: false, current: { kind: 'due', exercise: { sentence_pl: word, answer_keys: { a: { fragments: { g: word } } }, prompt: [{ gap_id: 'g' }] } } });
    (window as any).fetch = async (path: string, options?: RequestInit) => ({ ok: true, json: async () => {
      if (path === '/api/study/overview') return { dueCount: 1, newCount: 0, nextDueAt: null };
      if (path === '/api/cloze/assignments' && options?.method === 'POST') { creates++; return card('one', 'casa'); }
      if (path.endsWith('/answers')) { submitted = JSON.parse(String(options?.body)); return { ...card('one', 'casa'), current: null, finished: true, next: card('two', 'gatto') }; }
      return [];
    } });
    window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    (window.document.getElementById('cloze-review-start') as HTMLButtonElement).click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    (window.document.querySelector('#cloze-prompt input') as HTMLInputElement).value = 'casa';
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    (window.document.querySelector('[data-rating="4"]') as HTMLButtonElement).click();
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(submitted.advance, true);
    assert.equal(submitted.advanceMode, 'review');
    assert.equal(creates, 1);
    assert.equal(window.document.getElementById('cloze-polish')!.textContent, 'gatto');
  } finally { dom.window.close(); }
});

test('resuming a completed assignment does not announce completion before loading the next exercise', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    window.localStorage.setItem('filippo.cloze.assignment', 'finished');
    window.localStorage.setItem('filippo.cloze.mode', 'new');
    const states: string[] = [];
    const progress = window.document.getElementById('cloze-progress')!;
    const observer = new window.MutationObserver(() => states.push(progress.textContent || ''));
    observer.observe(progress, { childList: true, subtree: true, characterData: true });
    (window as any).fetch = async (path: string, options?: RequestInit) => ({ ok: true, json: async () => {
      if (path === '/api/study/overview') return { dueCount: 0, newCount: 1 };
      if (path === '/api/cloze/assignments/finished') return { id: 'finished', status: 'ready', finished: true, current: null, failures: {} };
      if (path === '/api/cloze/assignments' && options?.method === 'POST') return { id: 'next', status: 'ready', finished: false, failures: {}, current: { kind: 'new', exercise: { sentence_pl: 'Nowe zdanie', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } } };
      return [];
    } });
    window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(window.document.getElementById('cloze-polish')!.textContent, 'Nowe zdanie');
    assert.ok(!states.some((state) => /zakończon/.test(state)), states.join(', '));
    observer.disconnect();
  } finally { dom.window.close(); }
});

test('a rejected old pending answer remains saved until the learner discards it', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    const pending = { assignmentId: 'old', eventId: randomUUID(), position: 2, responses: { g: 'casa' }, rating: 3, mistakeCount: 0 };
    window.localStorage.setItem('filippo.cloze.assignment', 'old');
    window.localStorage.setItem('filippo.cloze.pending', JSON.stringify(pending));
    (window as any).fetch = async (path: string) => {
      if (path.endsWith('/answers')) return { ok: false, status: 409, json: async () => ({ message: 'Ta pozycja jest nieaktualna.' }) };
      if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 0, newCount: 0 }) };
      return { ok: true, json: async () => ({ id: 'old', status: 'ready', current: null, finished: true, requestedCount: 1, completedCount: 1, missingCount: 0, failures: {} }) };
    };
    window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.deepEqual(JSON.parse(window.localStorage.getItem('filippo.cloze.pending')!), pending);
    assert.equal(window.document.getElementById('cloze-discard-pending')!.hidden, false);
    assert.match(window.document.getElementById('cloze-error')!.textContent!, /pozostaje zachowana/);
  } finally { dom.window.close(); }
});

for (const mode of ['new', 'review'] as const) {
  for (const remaining of [true, false]) {
    test(`${mode} session continues only its chosen mode, remaining: ${remaining}`, async () => {
      const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
      const script = ((await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'))).replaceAll("window.location.href = '/'", "window.__navigationTarget = '/'");
      const dom = new JSDOM(html, { url: `http://localhost/cloze.html?start=${mode}`, runScripts: 'outside-only' });
      try {
        const { window } = dom;
        Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
        let answered = false;
        const modes: string[] = [];
        const card = (id: string) => ({ id, status: 'ready', failures: {}, finished: false, current: { kind: mode === 'new' ? 'new' : 'due', exercise: { sentence_pl: id, answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } } });
        (window as any).fetch = async (path: string, options?: RequestInit) => ({ ok: true, json: async () => {
          if (path === '/api/study/overview') return { dueCount: mode === 'review' && answered && !remaining ? 0 : 1, newCount: mode === 'new' && answered && !remaining ? 0 : 1 };
          if (path === '/api/today') return { activeAssignment: null };
          if (path === '/api/cloze/assignments' && options?.method === 'POST') { modes.push(JSON.parse(String(options.body)).mode); return card(`card${modes.length}`); }
          if (path.endsWith('/answers')) { answered = true; return { id: 'card1', status: 'ready', failures: {}, finished: true, current: null }; }
          return [];
        } });
        window.eval(script); await new Promise((resolve) => setTimeout(resolve, 10));
        const progress = window.document.getElementById('cloze-progress')!;
        const progressStates: string[] = [];
        const observer = new window.MutationObserver(() => progressStates.push(progress.textContent || ''));
        observer.observe(progress, { childList: true, subtree: true, characterData: true });
        (window.document.querySelector('#cloze-prompt input') as HTMLInputElement).value = 'casa';
        (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
        await new Promise((resolve) => setTimeout(resolve, 20));
        assert.deepEqual(modes, remaining ? [mode, mode] : [mode]);
        assert.equal(window.document.getElementById('cloze-confirm-review'), null);
        assert.equal(window.document.getElementById('cloze-confirm-new'), null);
        if (remaining) assert.ok(!progressStates.some((state) => /zakończon/.test(state)), `premature completion: ${progressStates.join(', ')}`);
        if (!remaining && mode === 'new') assert.match(window.document.getElementById('cloze-progress')!.textContent!, /zakończon/);
        if (!remaining && mode === 'review') assert.equal((window as any).__navigationTarget, '/');
        if (remaining) assert.equal((window as any).__navigationTarget, undefined);
        observer.disconnect();
        assert.equal(window.localStorage.getItem('filippo.cloze.mode'), mode);
      } finally { dom.window.close(); }
    });
  }
}

test('a wrong answer warns before correction regardless of its length', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  for (const value of ['cax', 'casx', 'casax']) {
    const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
    try {
      const { window } = dom;
      const card = { kind: 'new', exercise: { sentence_pl: 'Dom.', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } };
      (window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 0, newCount: 1 } : path === '/api/cloze/assignments' ? { id: 's', status: 'ready', failures: {}, current: card } : [] });
      window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
      (window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
      const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
      const form = window.document.getElementById('cloze-answer-form') as HTMLFormElement;
      const submit = () => form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
      input.value = value; input.dispatchEvent(new window.Event('input', { bubbles: true }));
      const mistakes = JSON.parse(window.localStorage.getItem('filippo.cloze.draft')!).mistakes;
      submit();
      assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.draft')!).stage, 'typing', value);
      assert.equal(window.document.querySelectorAll('.cloze-wrong').length, value.length);
      assert.match(window.document.getElementById('cloze-status')!.textContent!, /niepełna|błędna/);
      assert.equal(window.localStorage.getItem('filippo.cloze.pending'), null);
      if (value.length >= 4) assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.draft')!).mistakes, mistakes);
      if (value === 'casx') {
        const resumed = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
        try {
          resumed.window.localStorage.setItem('filippo.cloze.assignment', 's');
          resumed.window.localStorage.setItem('filippo.cloze.draft', window.localStorage.getItem('filippo.cloze.draft')!);
          (resumed.window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 0, newCount: 1 } : { id: 's', status: 'ready', failures: {}, current: card } });
          resumed.window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
          assert.match(resumed.window.document.getElementById('cloze-status')!.textContent!, /błędna/);
          assert.match(resumed.window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!.getAttribute('aria-description')!, /błędna/);
          assert.equal(resumed.window.document.querySelectorAll('.cloze-wrong').length, 4);
        } finally { resumed.window.close(); }
      }
      submit();
      assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.draft')!).stage, 'correction');
      assert.equal(window.document.querySelector('.cloze-expected')!.textContent, 'casa');
    } finally { dom.window.close(); }
  }
});

test('editing a full-length wrong answer resets the warning and allows a correction', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    const card = { kind: 'new', exercise: { sentence_pl: 'Dom.', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } };
    (window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 0, newCount: 1 } : path === '/api/cloze/assignments' ? { id: 's', status: 'ready', failures: {}, current: card } : [] });
    window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
    (window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); await new Promise((resolve) => setTimeout(resolve, 0));
    const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
    const form = window.document.getElementById('cloze-answer-form') as HTMLFormElement;
    const type = (value: string) => { input.value = value; input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    const submit = () => form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    type('casx'); submit(); type('cas'); type('casy');
    assert.equal(window.document.getElementById('cloze-status')!.textContent, '');
    submit(); assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.draft')!).stage, 'typing');
    assert.match(window.document.getElementById('cloze-status')!.textContent!, /błędna/);
    type('cas'); type('casa'); submit();
    assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.draft')!).stage, 'rating');
    assert.equal(window.document.querySelector('#cloze-ratings [data-rating="2"]')!.getAttribute('aria-pressed'), 'true');
  } finally { dom.window.close(); }
});

test('incomplete answer warns before rating, recolors on edit and warns again if still incomplete', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    const card = { kind: 'new', exercise: { sentence_pl: 'Dom.', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } };
    (window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 0, newCount: 1 } : path === '/api/cloze/assignments' ? { id: 's', status: 'ready', failures: {}, current: card } : [] });
    window.eval(script);
    await new Promise((resolve) => setTimeout(resolve, 0));
    (window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
    const form = window.document.getElementById('cloze-answer-form') as HTMLFormElement;
    const type = (value: string) => { input.value = value; input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    const submit = () => form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    type('ca'); submit();
    assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.draft')!).mistakes, 1);
    assert.equal(window.document.querySelectorAll('.cloze-wrong').length, 2);
    assert.equal(input.disabled, false);
    assert.equal(window.document.getElementById('cloze-feedback')!.hidden, true);
    assert.match(window.document.getElementById('cloze-status')!.textContent!, /niepełna/);
    type('cas');
    assert.equal(window.document.querySelectorAll('.cloze-correct').length, 3);
    assert.equal(window.document.querySelectorAll('.cloze-wrong').length, 0);
    submit();
    assert.equal(window.document.querySelectorAll('.cloze-wrong').length, 3);
    assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.draft')!).mistakes, 1);
    assert.equal(window.document.getElementById('cloze-feedback')!.hidden, true);
    submit();
    assert.equal(window.document.getElementById('cloze-feedback')!.hidden, true);
    assert.equal(window.document.querySelector('.cloze-expected')!.textContent, 'casa');
    const rewrite = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
    rewrite.value = 'casa'; rewrite.dispatchEvent(new window.Event('input', { bubbles: true })); submit();
    assert.equal(window.document.getElementById('cloze-feedback')!.hidden, false);
    assert.equal(window.document.getElementById('cloze-rating'), null);
  } finally { dom.window.close(); }
});

test('completing an incomplete answer restores coloring and proceeds to its earned rating', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
    const sent: any[] = [];
    const card = { kind: 'new', exercise: { sentence_pl: 'Dom.', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } };
    (window as any).fetch = async (path: string, options?: RequestInit) => ({ ok: true, json: async () => { if (path.endsWith('/answers')) { sent.push(JSON.parse(String(options?.body))); return { id: 's', status: 'ready', finished: true, current: null }; } return path === '/api/study/overview' ? { dueCount: 0, newCount: 1 } : path === '/api/cloze/assignments' ? { id: 's', status: 'ready', failures: {}, current: card } : []; } });
    window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
    (window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!, form = window.document.getElementById('cloze-answer-form') as HTMLFormElement;
    const type = (value: string) => { input.value = value; input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    const submit = () => form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    type('ca'); submit(); type('casa');
    assert.equal(window.document.querySelectorAll('.cloze-correct').length, 4);
    submit(); assert.equal(window.document.querySelector('#cloze-ratings [data-rating="3"]')!.getAttribute('aria-pressed'), 'true');
    window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(sent[0].rating, 3); assert.equal(sent[0].mistakeCount, 1);
  } finally { dom.window.close(); }
});

test('a multi-field answer with text still warns when another field is empty', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    const card = { kind: 'new', exercise: { sentence_pl: 'Przykład.', answer_keys: { a: { fragments: { g1: 'casa', g2: 'mia' } } }, prompt: [{ gap_id: 'g1' }, { text: ' è ' }, { gap_id: 'g2' }] } };
    (window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 0, newCount: 1 } : path === '/api/cloze/assignments' ? { id: 's', status: 'ready', failures: {}, current: card } : [] });
    window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
    (window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); await new Promise((resolve) => setTimeout(resolve, 0));
    const form = window.document.getElementById('cloze-answer-form') as HTMLFormElement;
    const inputs = [...window.document.querySelectorAll<HTMLInputElement>('#cloze-prompt input')];
    const submit = () => form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    inputs[0].value = 'casa'; inputs[0].dispatchEvent(new window.Event('input', { bubbles: true }));
    submit();
    assert.equal(window.document.querySelectorAll('.cloze-wrong').length, 4);
    assert.equal(window.document.getElementById('cloze-feedback')!.hidden, true);
    submit();
    const rewrite = [...window.document.querySelectorAll<HTMLInputElement>('#cloze-prompt input')];
    rewrite[0].value = 'casa'; rewrite[1].value = 'mia'; submit();
    assert.equal(window.document.getElementById('cloze-rating'), null);
  } finally { dom.window.close(); }
});

test('an empty answer immediately opens correction, then rating with Again', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    const card = { kind: 'new', exercise: { sentence_pl: 'Dom.', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } };
    (window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 0, newCount: 1 } : path === '/api/cloze/assignments' ? { id: 's', status: 'ready', failures: {}, current: card } : [] });
    window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
    (window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); await new Promise((resolve) => setTimeout(resolve, 0));
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(window.document.getElementById('cloze-feedback')!.hidden, true);
    assert.equal(window.document.querySelector('.cloze-expected')!.textContent, 'casa');
    assert.equal(window.document.getElementById('cloze-correction-note'), null);
    assert.equal(window.document.getElementById('cloze-status')!.textContent, '');
    window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!.value = 'casa';
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(window.document.getElementById('cloze-feedback')!.hidden, false);
    assert.equal(window.document.getElementById('cloze-rating'), null);
  } finally { dom.window.close(); }
});

test('a typing mistake and an incomplete submission together lead to Hard', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    const card = { kind: 'new', exercise: { sentence_pl: 'Dom.', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } };
    (window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 0, newCount: 1 } : path === '/api/cloze/assignments' ? { id: 's', status: 'ready', failures: {}, current: card } : [] });
    window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
    (window.document.getElementById('cloze-start-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); await new Promise((resolve) => setTimeout(resolve, 0));
    const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!, form = window.document.getElementById('cloze-answer-form') as HTMLFormElement;
    const type = (value: string) => { input.value = value; input.dispatchEvent(new window.Event('input', { bubbles: true })); };
    const submit = () => form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    type('cax'); type('ca'); submit(); type('casa'); submit();
    assert.equal(window.document.querySelector('#cloze-ratings [data-rating="2"]')!.getAttribute('aria-pressed'), 'true');
    assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.draft')!).mistakes, 2);
  } finally { dom.window.close(); }
});

test('review availability refreshes at the due time, every ten minutes and when returning to the tab', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    let due = false, calls = 0, posts = 0;
    let dueCallback: (() => void) | undefined, periodic: (() => void) | undefined, interval = 0;
    (window as any).setTimeout = (callback: () => void) => { dueCallback = callback; return 1; };
    (window as any).clearTimeout = () => {};
    (window as any).setInterval = (callback: () => void, ms: number) => { periodic = callback; interval = ms; return 2; };
    (window as any).fetch = async (path: string, options?: RequestInit) => {
      if (path === '/api/study/overview') { calls++; return { ok: true, json: async () => ({ dueCount: due ? 1 : 0, newCount: 0, nextDueAt: due ? null : new Date(Date.now() + 60_000).toISOString() }) }; }
      if (options?.method === 'POST') posts++;
      return { ok: true, json: async () => [] };
    };
    window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(interval, 600_000);
    assert.ok(dueCallback);
    due = true; dueCallback!(); await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(window.document.getElementById('cloze-overview-due')!.textContent, '1');
    assert.equal((window.document.getElementById('cloze-review-start') as HTMLButtonElement).disabled, false);
    assert.equal(posts, 0, 'selection screen must not start an exercise');
    const afterDue = calls; periodic!(); await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(calls, afterDue + 1);
    Object.defineProperty(window.document, 'visibilityState', { configurable: true, value: 'visible' });
    window.document.dispatchEvent(new window.Event('visibilitychange')); await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(calls, afterDue + 2);
    assert.equal(posts, 0);
  } finally { dom.window.close(); }
});

test('new shortcut opens an exercise directly and preserves active or pending work', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  for (const scenario of ['empty', 'finished', 'active', 'pending', 'unavailable', 'active-error'] as const) {
    const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?start=new', runScripts: 'outside-only' });
    try {
      const { window } = dom;
      if (scenario === 'finished') window.localStorage.setItem('filippo.cloze.assignment', 'finished');
      if (scenario === 'pending') window.localStorage.setItem('filippo.cloze.pending', JSON.stringify({ eventId: randomUUID(), responses: { g: 'casa' } }));
      const card = { kind: 'new', exerciseId: 'ex', exercise: { sentence_pl: 'Nowe zdanie.', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } };
      const posts: any[] = [];
      (window as any).fetch = async (path: string, options?: RequestInit) => {
        if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 0, newCount: scenario === 'unavailable' ? 0 : 1, nextDueAt: null }) };
        if (path === '/api/today') return scenario === 'active-error' ? { ok: false, status: 503, json: async () => ({ message: 'brak połączenia' }) } : { ok: true, json: async () => ({ activeAssignment: scenario === 'active' ? { id: 'existing', status: 'ready' } : null }) };
        if (path === '/api/cloze/assignments/finished') return { ok: true, json: async () => ({ id: 'finished', status: 'ready', finished: true, current: null, failures: {} }) };
        if (path === '/api/cloze/assignments/existing') return { ok: true, json: async () => ({ id: 'existing', status: 'ready', finished: false, current: card, failures: {} }) };
        if (path === '/api/cloze/assignments' && options?.method === 'POST') { posts.push(JSON.parse(String(options.body))); return { ok: true, json: async () => ({ id: 'new', status: 'ready', finished: false, current: card, failures: {} }) }; }
        throw new Error(`unexpected ${path}`);
      };
      window.eval(script); await new Promise((resolve) => setTimeout(resolve, 10));
      assert.deepEqual(posts, scenario === 'empty' || scenario === 'finished' ? [{ mode: 'new' }] : [], scenario);
      if (['empty', 'finished', 'active'].includes(scenario)) assert.equal(window.document.getElementById('cloze-polish')!.textContent, 'Nowe zdanie.', scenario);
      if (scenario === 'pending') assert.ok(window.localStorage.getItem('filippo.cloze.pending'));
      if (scenario === 'active-error') assert.match(window.document.getElementById('cloze-error')!.textContent!, /brak połączenia/);
    } finally { dom.window.close(); }
  }
});

test('straight apostrophe is accepted while typing and rewriting a curly-apostrophe answer', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  for (const correction of [false, true]) {
    const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
    try {
      const { window } = dom;
      Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
      window.localStorage.setItem('filippo.cloze.assignment', 'apostrophe');
      const card = { kind: 'new', exercise: { sentence_pl: 'Dochodziły głosy.', answer_keys: { a: { fragments: { g: 'd’ognintorno' } } }, prompt: [{ text: 'Arrivavano ' }, { gap_id: 'g' }, { text: ' delle voci.' }] } };
      (window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 0, newCount: 1 } : { id: 'apostrophe', status: 'ready', failures: {}, current: card, finished: false } });
      window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
      const submit = () => (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
      if (correction) submit();
      const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
      for (const char of "d'ognintorno") { input.value += char; input.dispatchEvent(new window.Event('input', { bubbles: true })); }
      assert.equal(window.document.querySelectorAll('.cloze-wrong').length, 0, 'apostrophe does not mark the rest as wrong');
      submit();
      assert.equal(window.document.getElementById('cloze-rating'), null);
      if (correction) assert.equal(window.document.querySelector('#cloze-ratings [aria-pressed="true"]')!.getAttribute('data-rating'), '1');
      else assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.pending')!).rating, 4);
    } finally { dom.window.close(); }
  }
});

test('mobile rating controls mirror the proposed rating and submit the selected value', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
    window.localStorage.setItem('filippo.cloze.assignment', 'mobile');
    const card = { kind: 'due', position: 0, exercise: { sentence_pl: 'Dom.', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } };
    const started = { id: 'mobile', status: 'ready', failures: {}, current: card, finished: false };
    const sent: any[] = [];
    (window as any).fetch = async (path: string, options?: RequestInit) => ({ ok: true, json: async () => {
      if (path === '/api/study/overview') return { dueCount: 1, newCount: 0 };
      if (path.endsWith('/answers')) { sent.push(JSON.parse(String(options?.body))); return { ...started, current: null, finished: true }; }
      return started;
    } });
    window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
    const bar = window.document.getElementById('cloze-mobile-ratings')!;
    assert.equal(bar.parentElement?.id, 'cloze-card');
    assert.equal(bar.nextElementSibling?.textContent?.trim(), 'Zdanie po polsku');
    assert.equal(bar.hidden, true);
    const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
    for (const value of ['ca', 'cax', 'ca', 'casa']) { input.value = value; input.dispatchEvent(new window.Event('input', { bubbles: true })); }
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(bar.hidden, false);
    assert.equal(bar.querySelector('[data-rating="3"]')!.getAttribute('aria-pressed'), 'true');
    bar.querySelector<HTMLButtonElement>('[data-rating="3"]')!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(sent[0].rating, 3);
    assert.equal(bar.hidden, true);
  } finally { dom.window.close(); }
});

test('adjacent elided fragments form one answer without an added space', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  for (const [prefix, correction] of [["l'", false], ['dell’', false], ["l'", true]] as const) {
    const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
    try {
      const { window } = dom;
      Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
      window.localStorage.setItem('filippo.cloze.assignment', 'elision');
      const card = { kind: 'due', position: 0, exercise: { sentence_pl: 'Usunąłem tłuszcz.', answer_keys: { a: { fragments: { g1: prefix, g2: 'unto' } } }, prompt: [{ text: 'Ho tolto ' }, { gap_id: 'g1' }, { gap_id: 'g2' }, { text: '.' }] } };
      const started = { id: 'elision', status: 'ready', failures: {}, current: card, finished: false };
      const sent: any[] = [];
      (window as any).fetch = async (path: string, options?: RequestInit) => ({ ok: true, json: async () => {
        if (path === '/api/study/overview') return { dueCount: 1, newCount: 0 };
        if (path.endsWith('/answers')) { sent.push(JSON.parse(String(options?.body))); return { ...started, current: null, finished: true }; }
        return started;
      } });
      window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
      const form = window.document.getElementById('cloze-answer-form') as HTMLFormElement;
      if (correction) form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
      const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
      input.value = `${prefix.replace('’', "'")}unto`; input.dispatchEvent(new window.Event('input', { bubbles: true }));
      (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
      if (correction) {
        assert.equal(window.document.getElementById('cloze-feedback')!.hidden, false);
        assert.match(sentenceText(window.document)!, new RegExp(`^${prefix}unto – `));
        window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      } else assert.equal(window.document.getElementById('cloze-feedback')!.hidden, true);
      await new Promise((resolve) => setTimeout(resolve, 0));
      assert.deepEqual(sent[0].responses, correction ? { g1: '', g2: '' } : { g1: prefix, g2: 'unto' });
      assert.equal(sent[0].rating, correction ? 1 : 4);
    } finally { dom.window.close(); }
  }
});

test('Easy is sent automatically once and survives a failed save for retry', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
    window.localStorage.setItem('filippo.cloze.assignment', 'auto-easy');
    const current = { kind: 'new', exercise: { sentence_pl: 'Dom.', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } };
    const data = { id: 'auto-easy', status: 'ready', failures: {}, current, finished: false };
    const sent: any[] = [];
    (window as any).fetch = async (path: string, options?: RequestInit) => {
      if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: 0, newCount: 1 }) };
      if (path.endsWith('/answers')) {
        sent.push(JSON.parse(String(options?.body)));
        if (sent.length === 1) throw new Error('offline');
        return { ok: true, json: async () => ({ ...data, current: null, finished: true }) };
      }
      return { ok: true, json: async () => data };
    };
    window.eval(script); await new Promise((resolve) => setTimeout(resolve, 0));
    const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
    input.value = 'casa'; input.dispatchEvent(new window.Event('input', { bubbles: true }));
    const form = window.document.getElementById('cloze-answer-form') as HTMLFormElement;
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(sent.length, 1);
    assert.equal(sent[0].rating, 4);
    assert.equal(window.document.getElementById('cloze-feedback')!.hidden, true);
    assert.equal(window.document.getElementById('cloze-retry')!.hidden, false);
    assert.equal(JSON.parse(window.localStorage.getItem('filippo.cloze.pending')!).eventId, sent[0].eventId);
    (window.document.getElementById('cloze-retry') as HTMLButtonElement).click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(sent.length, 2);
    assert.equal(sent[1].eventId, sent[0].eventId);
    assert.equal(window.localStorage.getItem('filippo.cloze.pending'), null);
  } finally { dom.window.close(); }
});

test('choosing a learning mode resumes its own draft and preserves the other', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  for (const mode of ['review', 'new'] as const) {
    const dom = new JSDOM(html, { url: `http://localhost/cloze.html?start=${mode}`, runScripts: 'outside-only' });
    try {
      const { window } = dom;
      window.localStorage.setItem('filippo.cloze.assignment', 'new-id');
      window.localStorage.setItem('filippo.cloze.mode', 'new');
      window.localStorage.setItem('filippo.cloze.assignment.review', 'review-id');
      window.localStorage.setItem('filippo.cloze.assignment.new', 'new-id');
      const drafts = { 'new-id': { assignmentId: 'new-id', responses: { word: 'ca' }, mistakes: 0, stage: 'typing' }, 'review-id': { assignmentId: 'review-id', responses: { word: 'tr' }, mistakes: 0, stage: 'typing' } };
      for (const [id, draft] of Object.entries(drafts)) window.localStorage.setItem(`filippo.cloze.draft.${id}`, JSON.stringify(draft));
      window.localStorage.setItem('filippo.cloze.draft', JSON.stringify(drafts['new-id']));
      let posts = 0;
      (window as any).fetch = async (path: string, options?: RequestInit) => ({ ok: true, json: async () => {
        if (path === '/api/study/overview') return { dueCount: 1, newCount: 1 };
        if (path === '/api/today') return { activeAssignment: { id: 'new-id', kind: 'new' } };
        if (options?.method === 'POST') { posts++; return {}; }
        const id = path.endsWith('review-id') ? 'review-id' : 'new-id';
        return { id, status: 'ready', failures: {}, finished: false, current: { kind: id === 'review-id' ? 'due' : 'new', exercise: { sentence_pl: 'Przykład', answer_keys: { a: { fragments: { word: 'casa' } } }, prompt: [{ gap_id: 'word' }] } } };
      } });
      window.eval(script); await new Promise(resolve => setTimeout(resolve, 10));
      assert.equal(window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!.value, mode === 'review' ? 'tr' : 'ca');
      assert.equal(window.localStorage.getItem('filippo.cloze.draft.new-id'), JSON.stringify(drafts['new-id']));
      assert.equal(window.localStorage.getItem('filippo.cloze.draft.review-id'), JSON.stringify(drafts['review-id']));
      assert.equal(posts, 0);
    } finally { dom.window.close(); }
  }
});

test('choosing a different mode starts that mode without losing the previous draft', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?start=review', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    const draft = { assignmentId: 'old', responses: { word: 'ca' }, mistakes: 0, stage: 'typing' };
    window.localStorage.setItem('filippo.cloze.assignment', 'old');
    window.localStorage.setItem('filippo.cloze.mode', 'new');
    window.localStorage.setItem('filippo.cloze.draft', JSON.stringify(draft));
    const posts: unknown[] = [];
    const card = (id: string, kind: string) => ({ id, status: 'ready', failures: {}, finished: false, current: { kind, exercise: { sentence_pl: 'Przykład', answer_keys: { a: { fragments: { word: 'casa' } } }, prompt: [{ gap_id: 'word' }] } } });
    (window as any).fetch = async (path: string, options?: RequestInit) => ({ ok: true, json: async () => {
      if (path === '/api/study/overview') return { dueCount: 1, newCount: 1 };
      if (path === '/api/today') return { activeAssignment: { id: 'old', kind: 'new' } };
      if (options?.method === 'POST') { posts.push(JSON.parse(String(options.body))); return card('review-id', 'due'); }
      return card('old', 'new');
    } });
    window.eval(script); await new Promise(resolve => setTimeout(resolve, 10));
    assert.deepEqual(posts, [{ mode: 'review' }]);
    assert.equal(window.localStorage.getItem('filippo.cloze.assignment'), 'review-id');
    assert.equal(window.localStorage.getItem('filippo.cloze.draft.old'), JSON.stringify(draft));
  } finally { dom.window.close(); }
});

test('resuming a review restores its mode even when the last saved mode was new', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?resume=review-card', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    window.localStorage.setItem('filippo.cloze.mode', 'new');
    const card = { id: 'review-card', status: 'ready', finished: false, failures: {}, current: { kind: 'due', exercise: { sentence_pl: 'Dom', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } } };
    (window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 1, newCount: 1 } : card });
    window.eval(script); await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(window.localStorage.getItem('filippo.cloze.mode'), 'review');
    assert.equal(window.document.getElementById('cloze-page-title')!.textContent, 'Powtórki');
  } finally { dom.window.close(); }
});

test('a review that disappears at assignment ends without starting new learning', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = ((await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'))).replaceAll("window.location.href = '/'", "window.__navigationTarget = '/'");
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?start=review', runScripts: 'outside-only' });
  try {
    let available = true; const modes: string[] = [];
    (dom.window as any).fetch = async (path: string, options?: RequestInit) => {
      if (path === '/api/study/overview') return { ok: true, json: async () => ({ dueCount: available ? 1 : 0, newCount: 1 }) };
      if (path === '/api/today') return { ok: true, json: async () => ({ activeAssignment: null }) };
      if (options?.method === 'POST') { modes.push(JSON.parse(String(options.body)).mode); available = false; return { ok: false, status: 400, json: async () => ({ message: 'Brak powtórek.' }) }; }
      return { ok: true, json: async () => [] };
    };
    dom.window.eval(script); await new Promise((resolve) => setTimeout(resolve, 20));
    assert.deepEqual(modes, ['review']);
    assert.equal((dom.window as any).__navigationTarget, '/');
    assert.equal(dom.window.document.getElementById('cloze-error')!.hidden, true);
  } finally { dom.window.close(); }
});

test('resuming a finished review returns home only after availability is checked', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = ((await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'))).replaceAll("window.location.href = '/'", "window.__navigationTarget = '/'");
  for (const failOverview of [false, true]) {
    const dom = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
    try {
      const { window } = dom;
      window.localStorage.setItem('filippo.cloze.assignment', 'finished');
      window.localStorage.setItem('filippo.cloze.mode', 'review');
      (window as any).fetch = async (path: string) => {
        if (path === '/api/study/overview') {
          if (failOverview) throw new Error('offline');
          return { ok: true, json: async () => ({ dueCount: 0, newCount: 1 }) };
        }
        return { ok: true, json: async () => ({ id: 'finished', status: 'ready', failures: {}, current: null, finished: true }) };
      };
      window.eval(script);
      await new Promise((resolve) => setTimeout(resolve, 20));
      assert.equal((window as any).__navigationTarget, failOverview ? undefined : '/');
      if (failOverview) assert.match(window.document.getElementById('cloze-error')!.textContent!, /Nie udało się pobrać liczników/);
    } finally { dom.window.close(); }
  }
});

test('scrolling a long correction keeps the answer overlay aligned', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?start=new', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    const card = { id: 'long', status: 'ready', finished: false, failures: {}, current: { kind: 'new', exercise: { sentence_pl: 'Przykład', answer_keys: { a: { fragments: { g: 'riconoscimento del titolo di studio' } } }, prompt: [{ gap_id: 'g' }] } } };
    (window as any).fetch = async (path: string) => ({ ok: true, json: async () => path === '/api/study/overview' ? { dueCount: 0, newCount: 1 } : path === '/api/today' ? { activeAssignment: null } : card });
    window.eval(script); await new Promise((resolve) => setTimeout(resolve, 10));
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
    const overlay = input.nextElementSibling as HTMLElement;
    assert.ok(input.parentElement!.classList.contains('cloze-gap-wrap-correction'));
    input.scrollLeft = 120; input.dispatchEvent(new window.Event('scroll'));
    assert.equal(overlay.scrollLeft, 120);
  } finally { dom.window.close(); }
});

test('completing today’s package shows a recoverable goal screen and stops before the next assignment', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?start=new', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
    const card = { id: 'one', status: 'ready', failures: {}, finished: false, current: { kind: 'new', exercise: { sentence_pl: 'Dom', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } } };
    let creates = 0, claims = 0;
    (window as any).fetch = async (path: string, options?: RequestInit) => ({ ok: true, json: async () => {
      if (path === '/api/study/overview') return { dueCount: 0, newCount: 2 };
      if (path === '/api/today') return { activeAssignment: null };
      if (path === '/api/cloze/assignments' && options?.method === 'POST') { creates++; return card; }
      if (path.endsWith('/answers')) return { id: 'one', status: 'ready', failures: {}, finished: true, current: null };
      if (path === '/api/study/daily-goal/claim') { claims++; return { achieved: true, dayKey: new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) }; }
      return [];
    } });
    window.eval(script); await new Promise(resolve => setTimeout(resolve, 10));
    const input = window.document.querySelector<HTMLInputElement>('#cloze-prompt input')!;
    input.value = 'casa';
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(claims, 1);
    assert.equal(creates, 1);
    assert.equal(window.document.getElementById('cloze-daily-goal')!.hidden, false);
    assert.equal(window.document.getElementById('cloze-exercise-panel')!.hidden, true);
    assert.ok(window.localStorage.getItem('filippo.cloze.daily-goal-pending'));
    assert.equal((window.document.getElementById('cloze-daily-goal-home') as HTMLAnchorElement).getAttribute('href'), '/');
    const restored = new JSDOM(html, { url: 'http://localhost/cloze.html', runScripts: 'outside-only' });
    try {
      restored.window.localStorage.setItem('filippo.cloze.daily-goal-pending', window.localStorage.getItem('filippo.cloze.daily-goal-pending')!);
      (restored.window as any).fetch = async () => ({ ok: true, json: async () => ({ dueCount: 0, newCount: 1 }) });
      restored.window.eval(script);
      assert.equal(restored.window.document.getElementById('cloze-daily-goal')!.hidden, false);
      const home = restored.window.document.getElementById('cloze-daily-goal-home')!;
      home.addEventListener('click', event => event.preventDefault());
      home.click();
      assert.equal(restored.window.localStorage.getItem('filippo.cloze.daily-goal-pending'), null);
    } finally { restored.window.close(); }
  } finally { dom.window.close(); }
});

test('a failed daily goal check retries the same saved answer and still shows the goal', async () => {
  const html = await readFile(join(process.cwd(), 'public/cloze.html'), 'utf8');
  const script = (await readFile(join(process.cwd(), 'dist/browser/cloze-answer-evaluation.js'), 'utf8')) + '\n' + (await readFile(join(process.cwd(), 'dist/browser/cloze.js'), 'utf8'));
  const dom = new JSDOM(html, { url: 'http://localhost/cloze.html?start=new', runScripts: 'outside-only' });
  try {
    const { window } = dom;
    Object.defineProperty(window.crypto, 'randomUUID', { value: randomUUID });
    const card = { id: 'one', status: 'ready', failures: {}, finished: false, current: { kind: 'new', exercise: { sentence_pl: 'Dom', answer_keys: { a: { fragments: { g: 'casa' } } }, prompt: [{ gap_id: 'g' }] } } };
    const events: string[] = []; let claims = 0;
    (window as any).fetch = async (path: string, options?: RequestInit) => {
      if (path === '/api/study/daily-goal/claim' && ++claims === 1) throw new Error('offline');
      return { ok: true, json: async () => {
        if (path === '/api/study/overview') return { dueCount: 0, newCount: 1 };
        if (path === '/api/today') return { activeAssignment: null };
        if (path === '/api/cloze/assignments' && options?.method === 'POST') return card;
        if (path.endsWith('/answers')) { events.push(JSON.parse(String(options?.body)).eventId); return { ...card, finished: true, current: null }; }
        if (path === '/api/study/daily-goal/claim') return { achieved: true, dayKey: new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) };
        return [];
      } };
    };
    window.eval(script); await new Promise(resolve => setTimeout(resolve, 10));
    (window.document.querySelector('#cloze-prompt input') as HTMLInputElement).value = 'casa';
    (window.document.getElementById('cloze-answer-form') as HTMLFormElement).dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.ok(window.localStorage.getItem('filippo.cloze.pending'));
    (window.document.getElementById('cloze-retry') as HTMLButtonElement).click();
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal(events.length, 2);
    assert.equal(events[0], events[1]);
    assert.equal(window.document.getElementById('cloze-daily-goal')!.hidden, false);
  } finally { dom.window.close(); }
});
