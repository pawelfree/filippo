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
  function processedLater(job: any): boolean {
    if (!Array.isArray(job.items) || !job.items.length || job.items.some((item: unknown) => typeof item !== 'string')) return false;
    const created = Date.parse(job.createdAt);
    if (!Number.isFinite(created)) return false;
    return allJobs.some((later) => later.status === 'ready'
      && Array.isArray(later.items)
      && JSON.stringify(later.items) === JSON.stringify(job.items)
      && Date.parse(later.createdAt) > created);
  }
  function render() {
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
      const completedLater = job.status === 'failed' && processedLater(job);
      const info = el('td', `${job.errorMessage || ''}${completedLater ? ' Taką samą paczkę przetworzono później.' : ''}`.trim());
      const action = document.createElement('td');
      if (job.status === 'failed' && !completedLater) {
        const retry = el('button', 'Ponów'); retry.type = 'button';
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
  }
  async function load() {
    if (busy) return;
    busy = true; refresh.disabled = true; setError('');
    try { allJobs = await request('/api/lexical-senses/generation-jobs'); render(); }
    catch (cause: any) { setError(cause?.message || 'Nie udało się odczytać zadań.'); }
    finally { busy = false; refresh.disabled = false; }
  }
  refresh.addEventListener('click', () => { void load(); });
  void load();
})();
