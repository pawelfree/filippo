(() => {
const ui = {
  items: document.getElementById('items')!,
  add: document.getElementById('add-item') as HTMLButtonElement,
  check: document.getElementById('check-items') as HTMLButtonElement,
  existingSection: document.getElementById('existing-section')!,
  existing: document.getElementById('existing-list')!,
  generate: document.getElementById('generate-senses') as HTMLButtonElement,
  saveResult: document.getElementById('save-result')!,
  status: document.getElementById('status')!,
  error: document.getElementById('error')!,
};
let checkId: string | null = null;
let checkedItems: string[] = [];
let busy = false;
let revision = 0;

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', label?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label !== undefined) node.textContent = label;
  return node;
}
function setStatus(message: string) { ui.status.textContent = message; }
function setError(message: string) { ui.error.textContent = message; ui.error.hidden = !message; }
function updateButtons() {
  ui.check.disabled = busy;
  ui.add.disabled = busy;
  ui.generate.disabled = busy || !checkId;
  ui.items.querySelectorAll<HTMLButtonElement>('.remove-item').forEach((button) => { button.disabled = busy; });
}
function invalidate() {
  revision += 1;
  checkId = null;
  checkedItems = [];
  ui.existingSection.hidden = true;
  ui.saveResult.replaceChildren();
  setStatus('Lista zmieniona. Sprawdź bazę ponownie.');
  updateButtons();
}
function addItem(value = ''): HTMLInputElement {
  const row = element('div', 'input-row');
  const input = element('input');
  input.type = 'text';
  input.autocomplete = 'off';
  input.placeholder = 'np. prendere una decisione';
  input.value = value;
  input.setAttribute('aria-label', 'Włoskie słowo lub wyrażenie');
  input.setAttribute('data-item-input', '');
  input.addEventListener('input', invalidate);
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !input.value.trim()) return;
    event.preventDefault();
    addItem().focus();
  });
  const remove = element('button', 'remove-item');
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  icon.setAttribute('viewBox', '0 0 24 24'); icon.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M4 6h16M9 6V4h6v2m3 0-1 14H7L6 6m4 3v8m4-8v8');
  path.setAttribute('fill', 'none'); path.setAttribute('stroke', 'currentColor');
  icon.append(path); remove.append(icon);
  remove.type = 'button';
  remove.setAttribute('aria-label', 'Usuń pozycję');
  remove.title = 'Usuń pozycję';
  remove.addEventListener('click', () => { row.remove(); invalidate(); if (!ui.items.children.length) addItem(); });
  row.append(input, remove);
  ui.items.append(row);
  invalidate();
  return input;
}
function items(): string[] {
  const values = [...ui.items.querySelectorAll<HTMLInputElement>('[data-item-input]')].map((input) => input.value.trim().replace(/\s+/g, ' ')).filter(Boolean);
  if (!values.length) throw new Error('Wpisz co najmniej jedno włoskie słowo lub wyrażenie.');
  if (new Set(values.map((value) => value.toLocaleLowerCase('it'))).size !== values.length) throw new Error('Usuń powtórzone pozycje z listy.');
  return values;
}
async function post(path: string, body: unknown): Promise<any> {
  const response = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(' ') : data.message || `Błąd ${response.status}`);
  return data;
}
function busyState(value: boolean, message: string) { busy = value; setStatus(message); updateButtons(); }
function renderExisting(result: any) {
  ui.existing.replaceChildren();
  const existingItems = result.items.filter((item: any) => item.existing.length);
  const heading = ui.existingSection.querySelector<HTMLElement>('.section-heading');
  const title = ui.existingSection.querySelector<HTMLElement>('#existing-heading');
  if (heading) heading.hidden = false;
  if (title) title.textContent = existingItems.length ? 'Istniejące znaczenia' : 'Brak istniejących znaczeń w bazie';
  ui.existing.hidden = existingItems.length === 0;
  for (const item of existingItems) {
    const card = element('article', 'existing-card');
    card.append(element('h3', '', item.input));
    card.append(element('p', 'badge existing-badge', `Już w bazie: ${item.existing.length}`));
    for (const sense of item.existing) card.append(element('p', '', `${sense.part_of_speech || '—'} · ${sense.definition_it}${sense.definition_pl ? ` · ${sense.definition_pl}` : ''}`));
    card.append(element('p', 'hint', 'Możesz usunąć tę pozycję z listy lub zachować ją, aby znaleźć inne znaczenie.'));
    ui.existing.append(card);
  }
  ui.existingSection.hidden = false;
}

ui.add.addEventListener('click', () => addItem().focus());
ui.check.addEventListener('click', async () => {
  if (busy) return;
  try {
    const values = items();
    const startedAt = revision;
    setError('');
    busyState(true, 'Sprawdzanie bazy…');
    const result = await post('/api/lexical-senses/check', { items: values });
    if (revision !== startedAt) { setStatus('Lista zmieniła się podczas sprawdzania. Sprawdź ją ponownie.'); return; }
    checkId = result.checkId;
    checkedItems = values;
    renderExisting(result);
    setStatus('Lista sprawdzona. Możesz uruchomić generowanie.');
  } catch (error) { setError((error as Error).message); setStatus('Nie udało się sprawdzić listy.'); }
  finally { busy = false; updateButtons(); }
});
ui.generate.addEventListener('click', async () => {
  if (busy || !checkId) return;
  const previousItems = checkedItems;
  const previousCheckId = checkId;
  try {
    setError('');
    ui.items.replaceChildren();
    busyState(true, 'Zlecanie generowania…');
    await post('/api/lexical-senses/generation-jobs', { checkId: previousCheckId, items: previousItems });
    checkId = null;
    checkedItems = [];
    ui.existingSection.hidden = true;
    addItem();
    const link = document.createElement('a');
    link.href = '/generation-proposals.html';
    link.textContent = 'Przejdź do propozycji do przetworzenia';
    ui.saveResult.replaceChildren(link);
    setStatus('Zadanie zlecone. Możesz dodać kolejną partię albo sprawdzić propozycje później.');
  } catch (error) {
    for (const item of previousItems) addItem(item);
    setError((error as Error).message);
    setStatus('Nie udało się zlecić generowania. Sprawdź listę i spróbuj ponownie.');
  } finally { busy = false; updateButtons(); }
});
addItem();
const photoInput = document.getElementById('photos') as HTMLInputElement;
const photoButton = document.getElementById('recognize-photos') as HTMLButtonElement;
const clearPhotos = document.getElementById('clear-photos') as HTMLButtonElement;
const photoProgress = document.getElementById('photo-progress')!;
const photoResult = document.getElementById('photo-result')!;
let photoRunning = false;
function clearPhotoMessages() { photoProgress.replaceChildren(); photoResult.replaceChildren(); }
photoInput.addEventListener('change', () => {
  clearPhotoMessages();
  clearPhotos.hidden = !photoInput.files?.length;
});
clearPhotos.addEventListener('click', () => {
  if (photoRunning) return;
  photoInput.value = '';
  clearPhotos.hidden = true;
  clearPhotoMessages();
});
async function photoData(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 2048 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Nie można przygotować zdjęcia.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.88);
  } finally { URL.revokeObjectURL(url); }
}
photoButton.addEventListener('click', async () => {
  if (photoRunning) return;
  const files = [...(photoInput.files || [])];
  if (!files.length) { photoProgress.textContent = 'Wybierz co najmniej jedno zdjęcie.'; return; }
  photoRunning = true; photoButton.disabled = true; photoInput.disabled = true; clearPhotos.disabled = true;
  photoResult.replaceChildren();
  let submitted = 0;
  const failed: string[] = [];
  try {
    for (const [index, file] of files.entries()) {
      photoProgress.textContent = `Wysyłanie zdjęcia ${index + 1} z ${files.length}…`;
      try { const job = await post('/api/lexical-senses/photo-jobs', { image: await photoData(file), fileName: file.name }); if (job?.status !== 'queued') throw new Error('Nie udało się przetworzyć zdjęcia.'); submitted += 1; }
      catch { failed.push(file.name); }
    }
    photoProgress.textContent = `Przekazano ${submitted} ${submitted === 1 ? 'zdjęcie' : 'zdjęć'} do rozpoznania. Stan jest dostępny w administracji.`;
    if (failed.length) photoResult.append(element('p', 'govuk-error-message', `Nie udało się przetworzyć: ${failed.join(', ')}.`));
    if (submitted) { const link = element('a', 'govuk-link', 'Zobacz stan rozpoznawania w administracji'); link.href = '/cloze-generation.html#photo-history'; photoResult.append(link); }
  } finally { photoRunning = false; photoButton.disabled = false; photoInput.disabled = false; clearPhotos.disabled = false; }
});

})();
