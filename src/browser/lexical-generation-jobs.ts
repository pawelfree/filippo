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
  let allJobs: any[] = [], selectedStatus = 'all', busy = false, openedJobId = '', detailRequest = 0;
  function recentJobs() {
    const created = (job: any) => { const time = Date.parse(job.createdAt); return Number.isFinite(time) ? time : -Infinity; };
    return [...allJobs].sort((a, b) => created(b) - created(a));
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
          event.preventDefault(); openedJobId = id; const requestId = ++detailRequest; dialogItems.replaceChildren(); dialogEmpty.hidden = false; dialogEmpty.textContent = 'Wczytywanie…'; dialog.showModal();
          void request(`/api/administration/report-overview/meaning/${encodeURIComponent(id)}`).then(data => {
            if (openedJobId !== id || requestId !== detailRequest || !dialog.open) return;
            const words = Array.isArray(data.items) ? data.items : [];
            for (const word of words) dialogItems.append(el('li', String(word)));
            dialogEmpty.textContent = 'Brak słów i wyrażeń.'; dialogEmpty.hidden = words.length > 0;
          }).catch(() => { if (openedJobId === id && requestId === detailRequest && dialog.open) dialogEmpty.textContent = 'Nie udało się odczytać szczegółów.'; });
        });
        items.append(details);
      }
      const created = el('td', new Date(job.createdAt).toLocaleString('pl-PL'));
      const state = el('td', labels[job.status] || job.status);
      const retryAttempt = job.status === 'failed' ? retryFor(job) : undefined;
      const info = el('td');
      if (job.status === 'failed') info.append((window as any).reportInfoButton(async () => { const data = await request(`/api/administration/report-overview/meaning/${encodeURIComponent(id)}`); return `${data.message || ''}${retryAttempt ? ' Zadanie zostało ponowione.' : ''}`.trim(); }, `meaning:${id}`));
      const action = document.createElement('td');
      if (job.status === 'failed' && !retryAttempt) {
        const retry = el('button', 'Ponów'); retry.type = 'button'; retry.dataset.retryJob = job.id;
        retry.addEventListener('click', async () => {
          if (busy) return;
          busy = true; retry.disabled = true; refresh.disabled = true; setError('');
          try {
            await request(`/api/lexical-senses/generation-jobs/${encodeURIComponent(job.id)}/retry`, { method: 'POST' });
            allJobs = await request('/api/administration/report-overview/meaning-jobs');
            selectedStatus = 'queued'; render();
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
      const updated = await request('/api/administration/report-overview/meaning-jobs');
      if (JSON.stringify(updated) !== JSON.stringify(allJobs) || !jobs.hasChildNodes()) { allJobs = updated; render(); }
      document.getElementById('lexical-history')!.dispatchEvent(new CustomEvent('filippo:report-result', { detail: { active: allJobs.some(item => ['starting', 'queued', 'running', 'waiting', 'stopping'].includes(item.status)) } }));
    }
    catch (cause: any) { setError(cause?.message || 'Nie udało się odczytać zadań.'); }
    finally { busy = false; refresh.disabled = false; }
  }
  dialog.addEventListener('close', () => {
    detailRequest++;
    const opener = [...jobs.querySelectorAll<HTMLAnchorElement>('a[data-job-details]')].find((link) => link.dataset.jobDetails === openedJobId);
    (opener || refresh).focus();
  });
  refresh.addEventListener('click', () => { void load(); });
  document.getElementById('lexical-history')!.addEventListener('filippo:report-load', () => { void load(true); });
})();
