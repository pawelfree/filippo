import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

const tick = () => new Promise(resolve => setTimeout(resolve, 0));

test('all reports share columns and show information only in a dialog', async () => {
  const dom = new JSDOM(await readFile('public/cloze-generation.html', 'utf8'), { url: 'http://localhost/cloze-generation.html?view=reports', runScripts: 'outside-only' });
  try {
    const win = dom.window as any;
    for (const id of ['report-info-dialog', 'photo-job-dialog', 'cloze-job-dialog', 'lexical-job-dialog']) {
      const dialog = win.document.getElementById(id);
      dialog.showModal = () => { dialog.open = true; };
      dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new win.Event('close')); };
    }
    const createdAt = '2026-12-18T10:00:00Z';
    win.fetch = async (path: string) => ({ ok: true, headers: { get: () => 'application/json' }, json: async () =>
      path.includes('/photo/photo') ? { message: 'Zdjęcie: lista.jpg. błąd zdjęcia', items: [] } :
      path.includes('photo-jobs') ? [{ id: 'photo', status: 'failed', fileName: 'lista.jpg', createdAt, errorMessage: 'błąd zdjęcia' }, { id: 'photo-ok', status: 'ready', createdAt }] :
      path.includes('meaning-jobs') ? [{ id: 'meaning', status: 'failed', createdAt, items: ['casa'], errorMessage: 'błąd znaczenia' }, { id: 'meaning-ok', status: 'ready', createdAt }] :
      [{ id: 'exercise', status: 'failed', createdAt, items: ['casa — dom'], generation: { processed: 0, total: 1 }, failures: { s: 'błąd ćwiczenia' } }] });
    for (const script of ['report-info', 'lexical-generation-jobs', 'cloze-generation', 'photo-jobs']) win.eval(await readFile(`dist/browser/${script}.js`, 'utf8'));
    await tick(); await tick();
    for (const id of ['lexical-history', 'cloze-history', 'photo-history']) win.document.getElementById(id).dispatchEvent(new win.Event('filippo:report-load'));
    for (let i = 0; i < 4; i++) await tick();
    for (const id of ['lexical-jobs', 'cloze-jobs', 'photo-jobs']) {
      const table = win.document.querySelector(`#${id} table`);
      assert.deepEqual([...table.querySelectorAll('th')].map((node: any) => node.textContent), ['Identyfikator zadania', 'Utworzono', 'Stan', 'Informacja', '']);
      for (const row of table.querySelectorAll('tbody tr')) {
        const info = row.cells[3];
        assert.ok(!info.textContent || info.querySelector('button[data-report-info]'));
        assert.doesNotMatch(info.textContent, /błąd|lista.jpg/i);
      }
    }
    const button = win.document.querySelector('[data-report-info="photo:photo"]'); button.focus(); button.click(); await tick();
    assert.match(win.document.querySelector('#report-info-message').textContent, /lista.jpg.*błąd zdjęcia/);
    win.document.querySelector('#report-info-dialog').close(); assert.equal(win.document.activeElement, button);
    button.click(); button.closest('tr').remove();
    win.document.querySelector('#report-info-dialog').close();
    assert.equal(win.document.activeElement, win.document.getElementById('photo-job-refresh'));
    const tab = [...win.document.querySelectorAll('#photo-job-tabs button')].find((item: any) => item.textContent.startsWith('Gotowe')) as any;
    tab.click(); assert.match(win.document.querySelector('#photo-jobs tbody').textContent, /photo-ok/); assert.equal(win.document.querySelector('[data-photo-job-details="photo"]'), null);
  } finally { dom.window.close(); }
});
