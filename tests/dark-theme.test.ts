import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

function luminance(value: string) {
  const match = /^#([0-9a-f]{6})$/i.exec(value.trim());
  assert.ok(match, `Expected a compiled colour, got ${value}`);
  const rgb = [0, 2, 4].map(index => parseInt(match[1].slice(index, index + 2), 16) / 255)
    .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function contrast(a: string, b: string) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

test('all application pages declare support for both system colour schemes', async () => {
  for (const file of (await readdir('public')).filter(name => name.endsWith('.html'))) {
    const html = await readFile(`public/${file}`, 'utf8');
    const doc = new JSDOM(html).window.document;
    assert.equal(doc.querySelector('meta[name="color-scheme"]')?.getAttribute('content'), 'light dark', file);
    if (file !== 'stored-lexical-senses.html') assert.ok(doc.querySelector('link[href="/assets/styles.css"]'), file);
  }
});

test('shared dark palette has readable text and chart colours', async () => {
  const doc = new JSDOM('<style></style>').window.document;
  doc.querySelector('style')!.textContent = await readFile('dist/browser/styles.css', 'utf8');
  const rules = Array.from(doc.styleSheets[0].cssRules);
  const light = rules.find((rule: any) => rule.selectorText === ':root' && rule.style?.getPropertyValue('--filippo-text')) as any;
  const media = rules.find((rule: any) => rule.conditionText === '(prefers-color-scheme: dark)' && Array.from(rule.cssRules as any[]).some((item: any) => item.selectorText === ':root' && item.style?.getPropertyValue('--filippo-text'))) as any;
  assert.ok(light); assert.ok(media);
  const dark = Array.from(media.cssRules as any[]).find((rule: any) => rule.selectorText === ':root') as any;
  assert.equal(dark.style.getPropertyValue('color-scheme'), 'dark');
  const value = (name: string) => dark.style.getPropertyValue(`--filippo-${name}`).trim() || light.style.getPropertyValue(`--filippo-${name}`).trim();
  for (const text of ['text', 'accent', 'link', 'muted', 'expected', 'error']) {
    for (const background of ['surface', 'subtle']) {
      const ratio = contrast(value(text), value(background));
      assert.ok(ratio >= 4.5, `${text} on ${background}: ${ratio.toFixed(2)}`);
    }
  }
  for (const background of ['primary', 'primary-blue', 'danger-strong', 'notice-background']) assert.ok(contrast(value('white'), value(background)) >= 4.5, background);
  assert.ok(contrast(value('chart-green-light'), value('black')) >= 3);
  assert.ok(contrast(value('chart-yellow-light'), value('track')) >= 3);
  assert.ok(contrast(value('black'), value('track')) >= 4.5);
  for (const role of ['answer-correct', 'answer-wrong']) {
    assert.ok(contrast(value(role), value('answer-surface')) >= 4.5, role);
  }
  assert.notEqual(value('answer-correct'), value('answer-wrong'));
  const used = new Set<string>();
  for (const file of (await readdir('dist/browser')).filter(name => name.endsWith('.css') && name !== 'govuk.css')) {
    const css = await readFile(`dist/browser/${file}`, 'utf8');
    for (const match of css.matchAll(/var\((--filippo-[a-z-]+)\)/g)) used.add(match[1]);
  }
  for (const name of used) assert.ok(light.style.getPropertyValue(name).trim(), `${name} is not defined in shared palette`);
});

test('cloze answer overlay uses distinct colours and the input keeps its text transparent', async () => {
  const css = await readFile('dist/browser/cloze.css', 'utf8');
  const doc = new JSDOM(`<style>${css}</style>`).window.document;
  const rules = Array.from(doc.styleSheets[0].cssRules) as any[];
  const rule = (selector: string) => rules.find(item => item.selectorText === selector)?.style;
  assert.equal(rule('.cloze-correct')?.color, 'var(--filippo-answer-correct)');
  assert.equal(rule('.cloze-wrong')?.color, 'var(--filippo-answer-wrong)');
  const input = rule('.lexical-panel input[type=text].cloze-gap');
  assert.ok(input);
  assert.equal(input.color, 'transparent');
  assert.equal(input.getPropertyValue('-webkit-text-fill-color'), 'transparent');
  assert.equal(input.background, 'var(--filippo-answer-surface)');
});

test('screen styles use shared semantic colours', async () => {
  for (const file of (await readdir('src/styles/pages')).filter(name => name.endsWith('.scss'))) {
    const source = await readFile(`src/styles/pages/${file}`, 'utf8');
    assert.doesNotMatch(source, /govuk\.govuk-(?:functional-)?colour\(/, file);
  }
});
