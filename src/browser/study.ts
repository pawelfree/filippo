(() => {
  const list = document.getElementById('sense-list')!;
  const search = document.getElementById('sense-search') as HTMLInputElement;
  const previous = document.getElementById('sense-prev') as HTMLButtonElement;
  const next = document.getElementById('sense-next') as HTMLButtonElement;
  const pageInfo = document.getElementById('sense-page')!;
  const status = document.getElementById('status')!;
  const error = document.getElementById('error')!;
  let page = 1, totalPages = 1, requestToken = 0;
  let timer: ReturnType<typeof setTimeout>;

  function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = ''): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag); node.textContent = text; return node;
  }
  function section(parent: HTMLElement, title: string, lines: string[]) {
    const values = lines.filter(Boolean); if (!values.length) return;
    const block = element('section'); block.append(element('h4', title));
    for (const value of values) block.append(element('p', value));
    parent.append(block);
  }
  function card(item: any) {
    const details = item.details || {};
    const article = element('details'); article.className = 'sense-card study-sense';
    article.open = true;
    const summary = element('summary', item.lexical_item_it || 'Znaczenie');
    article.append(summary);
    const content = element('div');
    section(content, 'Wyjaśnienie po włosku', [item.definition_it || '']);
    section(content, 'Wyjaśnienie po polsku', [item.definition_pl || details.definition_pl || '']);
    const additional = element('details'); additional.className = 'sense-additional';
    additional.append(element('summary', 'Dodatkowe informacje'));
    const meta = [item.part_of_speech || details.part_of_speech, details.language].filter(Boolean).join(' · ');
    if (meta) additional.append(element('p', meta));
    if (Array.isArray(details.glosses_pl)) section(additional, 'Polskie odpowiedniki', details.glosses_pl);
    const usage = details.usage || {};
    const usageLines: string[] = [];
    if (usage.register) usageLines.push(`Rejestr: ${usage.register}`);
    for (const [label, key] of [['Schematy', 'patterns_it'], ['Kolokacje', 'collocations_it'], ['Ograniczenia użycia', 'constraints_pl']]) {
      if (Array.isArray(usage[key]) && usage[key].length) usageLines.push(`${label}: ${usage[key].join(', ')}`);
    }
    section(additional, 'Użycie', usageLines);
    if (Array.isArray(details.examples)) section(additional, 'Przykłady', details.examples.map((example: any) => `${example.sentence_it} — ${example.translation_pl} (${example.origin === 'attested' ? 'poświadczony' : 'opracowany'}${example.evidence_id ? `, źródło ${example.evidence_id}` : ''})`));
    if (details.evidence && typeof details.evidence === 'object') section(additional, 'Źródła', Object.entries<any>(details.evidence).map(([id, source]) => `${id}: ${source.source_type} · ${source.locator} · ${Array.isArray(source.supports) ? source.supports.join(', ') : ''}`));
    if (additional.children.length > 1) content.append(additional);
    const actions = element('div'); actions.className = 'stored-icon-actions';
    const edit = element('button', 'Edytuj'); edit.type = 'button'; edit.className = 'secondary';
    const remove = element('button', 'Usuń'); remove.type = 'button'; remove.className = 'secondary';
    remove.addEventListener('click', async () => {
      if (!window.confirm('Usunąć to znaczenie?')) return;
      try {
        remove.disabled = true; error.hidden = true;
        const response = await fetch(`/api/lexical-senses/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
        const result = await response.json();
        if (!response.ok) throw new Error(Array.isArray(result.message) ? result.message.join(' ') : result.message || `Błąd ${response.status}`);
        await load(); status.textContent = 'Usunięto znaczenie.';
      } catch (cause: any) { error.textContent = cause?.message || 'Nie udało się usunąć znaczenia.'; error.hidden = false; }
      finally { remove.disabled = false; }
    });
    actions.append(edit, remove); content.append(actions);
    if (!item.editable) {
      edit.disabled = true;
      content.append(element('p', 'Ten starszy wpis nie ma pełnych danych i nie może być edytowany na tej stronie.'));
    } else {
      const form = element('form'); form.hidden = true;
      const italian = element('label', 'Włoskie wyjaśnienie');
      const italianInput = element('textarea'); italianInput.rows = 2; italianInput.value = item.definition_it || ''; italian.append(italianInput);
      const polish = element('label', 'Polskie wyjaśnienie');
      const polishInput = element('textarea'); polishInput.rows = 2; polishInput.value = item.definition_pl || ''; polish.append(polishInput);
      const save = element('button', 'Zapisz'); save.type = 'submit';
      const cancel = element('button', 'Anuluj'); cancel.type = 'button'; cancel.className = 'secondary';
      edit.addEventListener('click', () => { form.hidden = false; edit.hidden = true; italianInput.focus(); });
      cancel.addEventListener('click', () => { form.hidden = true; edit.hidden = false; italianInput.value = item.definition_it || ''; polishInput.value = item.definition_pl || ''; edit.focus(); });
      form.addEventListener('submit', async (event) => {
        event.preventDefault(); save.disabled = true; error.hidden = true;
        try {
          const response = await fetch(`/api/lexical-senses/${encodeURIComponent(item.id)}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ definition_it: italianInput.value, definition_pl: polishInput.value }) });
          const result = await response.json();
          if (!response.ok) throw new Error(Array.isArray(result.message) ? result.message.join(' ') : result.message || `Błąd ${response.status}`);
          await load(); status.textContent = `Zapisano zmiany dla „${result.lexical_item_it}”.`;
        } catch (cause: any) { error.textContent = cause?.message || 'Nie udało się zapisać znaczenia.'; error.hidden = false; }
        finally { save.disabled = false; }
      });
      form.append(italian, polish, save, cancel); content.append(form);
    }
    article.append(content); return article;
  }
  async function load() {
    const token = ++requestToken;
    status.textContent = 'Wczytywanie znaczeń…'; error.hidden = true;
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (search.value.trim()) params.set('search', search.value.trim());
      const response = await fetch(`/api/lexical-senses?${params}`);
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.message === 'string' ? data.message : `Błąd ${response.status}`);
      if (token !== requestToken) return;
      page = data.page; totalPages = data.totalPages;
      list.replaceChildren();
      if (!data.items.length) list.append(element('p', search.value.trim() ? 'Brak pasujących znaczeń.' : 'Brak zapisanych znaczeń.'));
      else for (const item of data.items) list.append(card(item));
      pageInfo.textContent = `Strona ${page} z ${totalPages}`;
      previous.disabled = page <= 1; next.disabled = page >= totalPages;
      const needsRestart = data.items.some((item: any) => !Object.hasOwn(item, 'details'));
      status.textContent = `Znalezione znaczenia: ${data.total}.` + (needsRestart ? ' Uruchom ponownie aplikację, aby zobaczyć pełne dane znaczeń.' : '');
    } catch (cause: any) {
      if (token !== requestToken) return;
      error.textContent = cause?.message || 'Nie udało się wczytać znaczeń.'; error.hidden = false;
      status.textContent = 'Nie udało się wczytać znaczeń.';
    }
  }
  search.addEventListener('input', () => { clearTimeout(timer); requestToken++; page = 1; timer = setTimeout(load, 250); });
  previous.addEventListener('click', () => { if (page > 1) { page--; void load(); } });
  next.addEventListener('click', () => { if (page < totalPages) { page++; void load(); } });
  void load();
})();
