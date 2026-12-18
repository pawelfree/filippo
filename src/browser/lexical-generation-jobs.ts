(() => {
  const tabs = document.getElementById('lexical-job-tabs')!;
  const jobs = document.getElementById('lexical-jobs')!;
  const dialog = document.getElementById('lexical-job-dialog') as HTMLDialogElement;
  const dialogItems = document.getElementById('lexical-job-dialog-items')!;
  const dialogEmpty = document.getElementById('lexical-job-dialog-empty')!;
  const error = document.getElementById('lexical-job-error')!;
  const refresh = document.getElementById('lexical-job-refresh') as HTMLButtonElement;
  const statuses = ['all', 'running', 'queued', 'ready', 'failed'];
  const labels: Record<string, string> = { all: 'Wszystkie', running: 'Generowanie', queued: 'W kolejce', ready: 'Gotowe', failed: 'Przerwane' };
  let allJobs: any[] = [], selectedStatus = 'all', busy = false, openedJobId = '';
  const reportOverview = (entries: any[] | null) => document.dispatchEvent(new CustomEvent('filippo:admin-job-status', { detail: { source: 'meanings', jobs: entries?.map(item => ({ status: item.status })) ?? null } }));
  function recentJobs() {
    const created = (job: any) => { const time = Date.parse(job.createdAt); return Number.isFinite(time) ? time : -Infinity; };
    return [...allJobs].sort((a, b) => created(b) - created(a)).slice(0, 20);
  }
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
    const focusedDetails = jobs.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.jobDetails : undefined;
    const focusedRetry = jobs.contains(document.activeElement) ? (document.activeElement as HTMLButtonElement).dataset.retryJob : undefined;
    const focusedInfo = jobs.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.reportInfo : undefined;
    tabs.replaceChildren(); jobs.replaceChildren();
    const recent = recentJobs();
    for (const state of statuses) {
      const count = state === 'all' ? recent.length : recent.filter((job) => job.status === state).length;
      const button = el('button', `${labels[state]} (${count})`); button.type = 'button';
      button.setAttribute('role', 'tab'); button.setAttribute('aria-selected', String(state === selectedStatus));
      button.addEventListener('click', () => { selectedStatus = state; render(); }); tabs.append(button);
    }
    const filtered = recent.filter((job) => selectedStatus === 'all' || job.status === selectedStatus);
    const table = document.createElement('table'); table.className = 'job-table';
    table.innerHTML = '<thead><tr><th>Identyfikator zadania</th><th>Utworzono</th><th>Stan</th><th>Informacja</th><th></th></tr></thead>';
    const body = document.createElement('tbody');
    for (const job of filtered) {
      const row = document.createElement('tr');
      const items = document.createElement('td');
      const id = typeof job.id === 'string' ? job.id : '';
      if (id) {
        const details = el('a', id.length > 10 ? `${id.slice(0, 10)}...` : id);
        details.href = '#lexical-job-dialog'; details.className = 'govuk-link'; details.title = id;
        details.dataset.jobDetails = id; details.setAttribute('aria-haspopup', 'dialog');
        details.setAttribute('aria-label', `Pokaż słowa i wyrażenia zadania ${id}`);
        details.addEventListener('click', (event) => {
          event.preventDefault(); openedJobId = id; dialogItems.replaceChildren();
          const words = Array.isArray(job.items) ? job.items : [];
          for (const word of words) dialogItems.append(el('li', String(word)));
          dialogEmpty.hidden = words.length > 0;
          dialog.showModal();
        });
        items.append(details);
      }
      const created = el('td', new Date(job.createdAt).toLocaleString('pl-PL'));
      const state = el('td', labels[job.status] || job.status);
      const retryAttempt = job.status === 'failed' ? retryFor(job) : undefined;
      const info = el('td');
      const message = `${job.errorMessage || ''}${retryAttempt ? ' Zadanie zostało ponowione.' : ''}`.trim();
      if (message) info.append((window as any).reportInfoButton(message, `meaning:${id}`));
      const action = document.createElement('td');
      if (job.status === 'failed' && !retryAttempt) {
        const retry = el('button', 'Ponów'); retry.type = 'button'; retry.dataset.retryJob = job.id;
        retry.addEventListener('click', async () => {
          if (busy) return;
          busy = true; retry.disabled = true; refresh.disabled = true; setError('');
          try {
            await request(`/api/lexical-senses/generation-jobs/${encodeURIComponent(job.id)}/retry`, { method: 'POST' });
            allJobs = await request('/api/lexical-senses/generation-jobs');
            selectedStatus = 'queued'; render(); reportOverview(recentJobs());
          } catch (cause: any) { setError(cause?.message || 'Nie udało się ponowić zadania.'); }
          finally { busy = false; retry.disabled = false; refresh.disabled = false; }
        });
        action.append(retry);
      }
      row.append(items, created, state, info, action); body.append(row);
    }
    if (!filtered.length) { const row = document.createElement('tr'); const cell = el('td', 'Brak zadań w tym stanie.'); cell.colSpan = 5; row.append(cell); body.append(row); }
    table.append(body); jobs.append(table);
    if (focusedTab >= 0) tabs.querySelectorAll<HTMLButtonElement>('button')[focusedTab]?.focus();
    else if (focusedDetails) [...jobs.querySelectorAll<HTMLAnchorElement>('a[data-job-details]')].find((link) => link.dataset.jobDetails === focusedDetails)?.focus();
    else if (focusedRetry) [...jobs.querySelectorAll<HTMLButtonElement>('button[data-retry-job]')].find((button) => button.dataset.retryJob === focusedRetry)?.focus();
    else if (focusedInfo) [...jobs.querySelectorAll<HTMLButtonElement>('[data-report-info]')].find(button => button.dataset.reportInfo === focusedInfo)?.focus();
  }
  async function load(background = false) {
    if (busy) return;
    busy = true; if (!background) refresh.disabled = true; setError('');
    try {
      const updated = await request('/api/lexical-senses/generation-jobs');
      if (JSON.stringify(updated) !== JSON.stringify(allJobs) || !jobs.hasChildNodes()) { allJobs = updated; render(); }
      reportOverview(recentJobs());
    }
    catch (cause: any) { reportOverview(null); setError(cause?.message || 'Nie udało się odczytać zadań.'); }
    finally { busy = false; refresh.disabled = false; }
  }
  dialog.addEventListener('close', () => {
    const opener = [...jobs.querySelectorAll<HTMLAnchorElement>('a[data-job-details]')].find((link) => link.dataset.jobDetails === openedJobId);
    (opener || refresh).focus();
  });
  refresh.addEventListener('click', () => { void load(); });
  window.setInterval(() => { if (!document.hidden) void load(true); }, 10_000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(true); });
  void load();
})();
