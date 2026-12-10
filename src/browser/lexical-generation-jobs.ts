(() => {
  const tabs = document.getElementById('lexical-job-tabs')!;
  const jobs = document.getElementById('lexical-jobs')!;
  const pagination = document.getElementById('lexical-job-pagination')!;
  const error = document.getElementById('lexical-job-error')!;
  const refresh = document.getElementById('lexical-job-refresh') as HTMLButtonElement;
  const statuses = ['all', 'running', 'queued', 'ready', 'failed'];
  const labels: Record<string, string> = { all: 'Wszystkie', running: 'Generowanie', queued: 'W kolejce', ready: 'Gotowe', failed: 'Przerwane' };
  let allJobs: any[] = [], selectedStatus = 'all', page = 1, busy = false;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = ''): HTMLElementTagNameMap[K] => { const node = document.createElement(tag); node.textContent = text; return node; };
  function setError(message: string) { error.textContent = message; error.hidden = !message; }
  async function request(path: string, options?: RequestInit) {
    const response = await fetch(path, options);
    const data = await response.json();
    if (!response.ok) throw new Error(typeof data?.message === 'string' ? data.message : `Błąd ${response.status}`);
    return data;
  }
  function retryFor(job: any): any | undefined {
    return allJobs.find((later) => later.retryOfId === job.id);
  }
  function render() {
    const focusedTab = [...tabs.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement);
    const focusedPage = [...pagination.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement);
    const focusedRetry = jobs.contains(document.activeElement) ? (document.activeElement as HTMLButtonElement).dataset.retryJob : undefined;
    tabs.replaceChildren(); jobs.replaceChildren(); pagination.replaceChildren();
    for (const state of statuses) {
      const count = state === 'all' ? allJobs.length : allJobs.filter((job) => job.status === state).length;
      const button = el('button', `${labels[state]} (${count})`); button.type = 'button';
      button.setAttribute('role', 'tab'); button.setAttribute('aria-selected', String(state === selectedStatus));
      button.addEventListener('click', () => { selectedStatus = state; page = 1; render(); }); tabs.append(button);
    }
    const filtered = allJobs.filter((job) => selectedStatus === 'all' || job.status === selectedStatus);
    const pages = Math.max(1, Math.ceil(filtered.length / 10)); page = Math.min(page, pages);
    const table = document.createElement('table'); table.className = 'job-table';
    table.innerHTML = '<thead><tr><th>Słowa i wyrażenia</th><th>Utworzono</th><th>Stan</th><th>Informacja</th><th></th></tr></thead>';
    const body = document.createElement('tbody');
    for (const job of filtered.slice((page - 1) * 10, page * 10)) {
      const row = document.createElement('tr');
      const items = el('td', Array.isArray(job.items) ? job.items.join(', ') : '');
      const created = el('td', new Date(job.createdAt).toLocaleString('pl-PL'));
      const state = el('td', labels[job.status] || job.status);
      const retryAttempt = job.status === 'failed' ? retryFor(job) : undefined;
      const info = el('td', `${job.errorMessage || ''}${retryAttempt ? ' Zadanie zostało ponowione.' : ''}`.trim());
      const action = document.createElement('td');
      if (job.status === 'failed' && !retryAttempt) {
        const retry = el('button', 'Ponów'); retry.type = 'button'; retry.dataset.retryJob = job.id;
        retry.addEventListener('click', async () => {
          if (busy) return;
          busy = true; retry.disabled = true; refresh.disabled = true; setError('');
          try {
            await request(`/api/lexical-senses/generation-jobs/${encodeURIComponent(job.id)}/retry`, { method: 'POST' });
            allJobs = await request('/api/lexical-senses/generation-jobs');
            selectedStatus = 'queued'; page = 1; render();
          } catch (cause: any) { setError(cause?.message || 'Nie udało się ponowić zadania.'); }
          finally { busy = false; retry.disabled = false; refresh.disabled = false; }
        });
        action.append(retry);
      }
      row.append(items, created, state, info, action); body.append(row);
    }
    if (!filtered.length) { const row = document.createElement('tr'); const cell = el('td', 'Brak zadań w tym stanie.'); cell.colSpan = 5; row.append(cell); body.append(row); }
    table.append(body); jobs.append(table);
    if (pages > 1) {
      const previous = el('button', 'Poprzednia'); previous.type = 'button'; previous.disabled = page === 1;
      previous.addEventListener('click', () => { page--; render(); });
      const next = el('button', 'Następna'); next.type = 'button'; next.disabled = page === pages;
      next.addEventListener('click', () => { page++; render(); });
      pagination.append(previous, el('span', `Strona ${page} z ${pages}`), next);
    }
    if (focusedTab >= 0) tabs.querySelectorAll<HTMLButtonElement>('button')[focusedTab]?.focus();
    else if (focusedPage >= 0) pagination.querySelectorAll<HTMLButtonElement>('button')[focusedPage]?.focus();
    else if (focusedRetry) [...jobs.querySelectorAll<HTMLButtonElement>('button[data-retry-job]')].find((button) => button.dataset.retryJob === focusedRetry)?.focus();
  }
  async function load(background = false) {
    if (busy) return;
    busy = true; if (!background) refresh.disabled = true; setError('');
    try {
      const updated = await request('/api/lexical-senses/generation-jobs');
      if (JSON.stringify(updated) !== JSON.stringify(allJobs) || !jobs.hasChildNodes()) { allJobs = updated; render(); }
    }
    catch (cause: any) { setError(cause?.message || 'Nie udało się odczytać zadań.'); }
    finally { busy = false; refresh.disabled = false; }
  }
  refresh.addEventListener('click', () => { void load(); });
  window.setInterval(() => { if (!document.hidden) void load(true); }, 10_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(true); });
  void load();
})();
