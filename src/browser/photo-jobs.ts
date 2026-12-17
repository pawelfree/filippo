(() => {
  const jobs = document.getElementById('photo-jobs')!;
  const error = document.getElementById('photo-job-error')!;
  const refresh = document.getElementById('photo-job-refresh') as HTMLButtonElement;
  const labels: Record<string, string> = { queued: 'W kolejce', running: 'Rozpoznawanie', ready: 'Gotowe', failed: 'Błąd' };
  let busy = false, previous = '';
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, value = ''): HTMLElementTagNameMap[K] => { const node = document.createElement(tag); node.textContent = value; return node; };
  function render(entries: any[]) {
    const expanded = new Set([...jobs.querySelectorAll<HTMLDetailsElement>('details[data-photo-job]')].filter((detail) => detail.open).map((detail) => detail.dataset.photoJob));
    jobs.replaceChildren();
    const table = el('table'); table.className = 'job-table';
    const header = document.createElement('thead'); const heading = document.createElement('tr');
    for (const title of ['Zdjęcie', 'Utworzono', 'Stan', 'Wynik']) heading.append(el('th', title));
    header.append(heading); table.append(header);
    const body = document.createElement('tbody');
    for (const job of entries) {
      const row = document.createElement('tr');
      const result = job.result ? `Rozpoznano: ${job.result.recognized.length}; nowe: ${job.result.added}; istniejące: ${job.result.existing}; nieczytelne: ${job.result.unrecognized}.` : '';
      const info = el('td', [result, job.errorMessage].filter(Boolean).join(' '));
      if (Array.isArray(job.result?.recognized) && job.result.recognized.length) {
        const details = el('details'); details.className = 'govuk-details'; details.dataset.photoJob = job.id; details.open = expanded.has(job.id);
        const summary = el('summary', 'Rozpoznane słowa i wyrażenia'); summary.className = 'govuk-details__summary';
        const list = el('ul'); list.className = 'govuk-list govuk-list--bullet';
        for (const word of job.result.recognized) list.append(el('li', String(word)));
        details.append(summary, list); info.append(details);
      }
      row.append(el('td', job.fileName), el('td', new Date(job.createdAt).toLocaleString('pl-PL')), el('td', labels[job.status] || job.status), info); body.append(row);
    }
    if (!entries.length) { const row = document.createElement('tr'); const cell = el('td', 'Brak zadań rozpoznawania zdjęć.'); cell.colSpan = 4; row.append(cell); body.append(row); }
    table.append(body); jobs.append(table);
  }
  async function load() {
    if (busy) return;
    busy = true; refresh.disabled = true;
    try {
      const response = await fetch('/api/lexical-senses/photo-jobs');
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('Nie udało się odczytać zadań zdjęć.');
      const entries = await response.json();
      if (!Array.isArray(entries)) throw new Error('Niepoprawna odpowiedź serwera.');
      const data = JSON.stringify(entries);
      if (data !== previous || !jobs.hasChildNodes()) { previous = data; render(entries); }
      error.hidden = true;
    } catch (cause) { error.textContent = (cause as Error).message; error.hidden = false; }
    finally { busy = false; refresh.disabled = false; }
  }
  refresh.addEventListener('click', () => { void load(); });
  window.setInterval(() => { if (!document.hidden) void load(); }, 10_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(); });
  void load();
})();
