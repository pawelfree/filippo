(() => {
const proposals = document.getElementById("proposals")!, status = document.getElementById("status")!, error = document.getElementById("error")!;
const notice = document.getElementById("job-notice")!, noticeText = document.getElementById("job-notice-text")!, noticeRefresh = document.getElementById("job-notice-refresh") as HTMLButtonElement;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = ''): HTMLElementTagNameMap[K] => { const node = document.createElement(tag); node.textContent = text; return node; };
const request = async (path: string, options?: RequestInit) => { const response = await fetch(path, options); const data = response.status === 204 ? null : await response.json(); if (!response.ok) throw new Error(data?.message || 'Błąd serwera.'); return data; };
const load = async () => { try {
  error.hidden = true; const all = await request("/api/lexical-senses/generation-proposals");
  proposals.replaceChildren();
  for (const p of all) {
    const card = el('article'); card.className = 'sense-card stored-card';
    const header = el('div'); header.className = 'stored-card-header';
    const actions = el('div'); actions.className = 'stored-icon-actions';
    header.append(el('h3', `${p.lexical_item_it} · ${p.part_of_speech}`), actions);
    card.append(header, el('p', p.definition_it));
    const definition = document.createElement('textarea'); definition.value = p.definition_pl; definition.rows = 2; card.append(definition);
    const glosses = Array.isArray(p.glosses_pl) ? p.glosses_pl.filter((value: unknown) => typeof value === 'string' && value.trim()) : [];
    if (glosses.length) {
      const equivalents = el('p'); equivalents.append(el('strong', 'Polskie odpowiedniki: '), document.createTextNode(glosses.join(', '))); card.append(equivalents);
    }
    const examples = Array.isArray(p.examples) ? p.examples.filter((example: any) => example && (typeof example.sentence_it === 'string' || typeof example.translation_pl === 'string')) : [];
    if (examples.length) {
      const list = el('ul'); list.className = 'govuk-list govuk-list--bullet';
      for (const example of examples) {
        const item = el('li');
        if (typeof example.sentence_it === 'string' && example.sentence_it.trim()) { const sentence = el('span', example.sentence_it); sentence.lang = 'it'; item.append(sentence); }
        if (typeof example.translation_pl === 'string' && example.translation_pl.trim()) { if (item.hasChildNodes()) item.append(document.createTextNode(' — ')); const translation = el('span', example.translation_pl); translation.lang = 'pl'; item.append(translation); }
        if (item.hasChildNodes()) list.append(item);
      }
      if (list.hasChildNodes()) card.append(el('strong', 'Przykłady:'), list);
    }
    const warnings = (p.validationWarnings || []).flatMap((entry: any) => entry.warnings || []);
    if (!p.examples?.length) warnings.push('Brak przykładu użycia.');
    if (warnings.length) { const box = el('div'); box.className = 'deferred'; box.append(el('strong', 'Braki w propozycji:')); const list = document.createElement('ul'); for (const warning of warnings) list.append(el('li', warning)); box.append(list); card.append(box); }
    const result = el('div'); result.setAttribute('role', 'alert'); let saving = false;
    const submit = async (confirmed: boolean) => {
      if (saving) return;
      saving = true; save.disabled = true; reject.disabled = true; result.className = ''; result.replaceChildren();
      try {
        const verdict = await request('/api/lexical-senses/generation-proposals/' + p.id + '/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ definition_pl: definition.value, confirmedDistinct: confirmed }) });
        if (verdict.status === 'saved') { await load(); status.textContent = 'Zapisano znaczenie.'; return; }
        if (verdict.status === 'conflict') { result.textContent = 'To znaczenie jest już zapisane w bazie.'; return; }
        result.append(el('p', 'Podobne znaczenie w bazie:'));
        for (const existing of verdict.existing || p.matches || []) result.append(el('p', `${existing.part_of_speech || '—'} · ${existing.definition_it}${existing.definition_pl ? ' · ' + existing.definition_pl : ''}`));
        const force = el('button', 'Zapisz mimo podobieństwa'); force.addEventListener('click', () => { void submit(true); });
        const leave = el('button', 'Pozostaw bez zmian'); leave.addEventListener('click', () => result.replaceChildren());
        result.append(force, leave);
      } catch (cause) { result.textContent = (cause as Error).message; result.className = 'error'; }
      finally { saving = false; save.disabled = false; reject.disabled = false; }
    };
    const save = el('button', '💾'); save.className = 'stored-icon-button'; save.setAttribute('aria-label', 'Zapisz znaczenie'); save.title = 'Zapisz znaczenie'; save.addEventListener('click', () => { void submit(false); });
    const reject = el('button', '🗑'); reject.className = 'secondary stored-icon-button'; reject.setAttribute('aria-label', 'Odrzuć propozycję'); reject.title = 'Odrzuć propozycję'; reject.addEventListener('click', async () => { try { reject.disabled = true; await request('/api/lexical-senses/generation-proposals/' + p.id + '/reject', { method: 'POST' }); await load(); status.textContent = 'Odrzucono propozycję.'; } catch (cause) { result.textContent = (cause as Error).message; result.className = 'error'; reject.disabled = false; } });
    actions.append(save, reject); card.append(result); proposals.append(card);
  }
  if (!all.length) proposals.append(el('p', 'Brak propozycji do przetworzenia.')); status.textContent = `Oczekujące propozycje: ${all.length}.`;
} catch (cause) { error.textContent = (cause as Error).message; error.hidden = false; } };
async function loadJobStatus() {
  noticeRefresh.disabled = true;
  try {
    const jobs: any[] = await request("/api/lexical-senses/generation-jobs");
    const active = jobs.filter((job) => job.status === "running" || job.status === "queued");
    const latest = jobs[0];
    notice.hidden = !active.length && latest?.status !== "failed";
    if (active.length) noticeText.textContent = `Trwa lub oczekuje przygotowanie znaczeń (${active.length} zadań).`;
    else if (latest?.status === "failed") noticeText.textContent = `Ostatnie generowanie znaczeń nie powiodło się. ${latest.errorMessage || "Sprawdź zadanie w administracji."}`;
  } catch {
    notice.hidden = false;
    noticeText.textContent = "Nie udało się sprawdzić stanu generowania znaczeń.";
  } finally { noticeRefresh.disabled = false; }
}
noticeRefresh.addEventListener("click", () => { void loadJobStatus(); });
void loadJobStatus();
void load();
})();
