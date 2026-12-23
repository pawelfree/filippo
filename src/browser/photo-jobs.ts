(() => {
  const jobs = document.getElementById('photo-jobs')!;
  const tabs = document.getElementById('photo-job-tabs')!;
  const error = document.getElementById('photo-job-error')!;
  const refresh = document.getElementById('photo-job-refresh') as HTMLButtonElement;
  const dialog = document.getElementById('photo-job-dialog') as HTMLDialogElement;
  const dialogItems = document.getElementById('photo-job-dialog-items')!;
  const dialogEmpty = document.getElementById('photo-job-dialog-empty')!;
  const labels: Record<string, string> = { starting: 'Rozpoczynanie', queued: 'W kolejce', running: 'Rozpoznawanie', ready: 'Gotowe', failed: 'Błąd' };
  let busy = false, previous = '', openedJobId = '', selectedStatus = 'all', detailRequest = 0;
  let allJobs: any[] = [];
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, value = ''): HTMLElementTagNameMap[K] => { const node = document.createElement(tag); node.textContent = value; return node; };
  function render(entries: any[]) {
    const focusedTab = [...tabs.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement);
    tabs.replaceChildren();
    const filters = ['all', 'starting', 'queued', 'running', 'ready', 'failed'];
    for (const status of filters) {
      const count = status === 'all' ? entries.length : entries.filter(item => item.status === status).length;
      const button = el('button', `${status === 'all' ? 'Wszystkie' : labels[status]} (${count})`);
      button.type = 'button'; button.setAttribute('role', 'tab'); button.setAttribute('aria-selected', String(status === selectedStatus));
      button.addEventListener('click', () => { selectedStatus = status; render(allJobs); }); tabs.append(button);
    }
    const visible = entries.filter(item => selectedStatus === 'all' || item.status === selectedStatus);
    const focusedJobId = jobs.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.photoJobDetails : undefined;
    const focusedInfo = jobs.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.reportInfo : undefined;
    jobs.replaceChildren();
    const table = el('table'); table.className = 'job-table';
    const header = document.createElement('thead'); const heading = document.createElement('tr');
    for (const title of ['Identyfikator zadania', 'Utworzono', 'Stan', 'Informacja', '']) heading.append(el('th', title));
    header.append(heading); table.append(header);
    const body = document.createElement('tbody');
    for (const job of visible) {
      const row = document.createElement('tr');
      const idCell = el('td');
      const id = typeof job.id === 'string' ? job.id : '';
      if (id) {
        const link = el('a', id.length > 10 ? `${id.slice(0, 10)}...` : id);
        link.href = '#photo-job-dialog'; link.className = 'govuk-link'; link.title = id;
        link.dataset.photoJobDetails = id; link.setAttribute('aria-haspopup', 'dialog');
        link.setAttribute('aria-label', `Pokaż słowa i wyrażenia zadania ${id}`);
        link.addEventListener('click', (event) => {
          event.preventDefault(); openedJobId = id; const requestId = ++detailRequest; dialogItems.replaceChildren();
          dialogEmpty.hidden = false; dialogEmpty.textContent = 'Wczytywanie…'; dialog.showModal();
          void detail(id).then(data => { if (openedJobId !== id || requestId !== detailRequest || !dialog.open) return; const words = Array.isArray(data.items) ? data.items : []; for (const word of words) dialogItems.append(el('li', String(word))); dialogEmpty.textContent = 'Brak rozpoznanych słów i wyrażeń.'; dialogEmpty.hidden = words.length > 0; }).catch(() => { if (openedJobId === id && requestId === detailRequest && dialog.open) dialogEmpty.textContent = 'Nie udało się odczytać szczegółów.'; });
        });
        idCell.append(link);
      }
      const info = el('td');
      info.append((window as any).reportInfoButton(async () => (await detail(id)).message, `photo:${id}`));
      row.append(idCell, el('td', new Date(job.createdAt).toLocaleString('pl-PL')), el('td', labels[job.status] || job.status), info, el('td')); body.append(row);
    }
    if (!visible.length) { const row = document.createElement('tr'); const cell = el('td', 'Brak zadań w tym stanie.'); cell.colSpan = 5; row.append(cell); body.append(row); }
    table.append(body); jobs.append(table);
    if (focusedTab >= 0) tabs.querySelectorAll<HTMLButtonElement>('button')[focusedTab]?.focus();
    else if (focusedJobId) [...jobs.querySelectorAll<HTMLAnchorElement>('a[data-photo-job-details]')].find((link) => link.dataset.photoJobDetails === focusedJobId)?.focus();
    else if (focusedInfo) [...jobs.querySelectorAll<HTMLButtonElement>('[data-report-info]')].find(button => button.dataset.reportInfo === focusedInfo)?.focus();
  }
  async function detail(id: string) { const response = await fetch(`/api/administration/report-overview/photo/${encodeURIComponent(id)}`); if (!response.ok) throw new Error('Błąd odczytu'); return response.json(); }
  async function load() {
    if (busy) return;
    busy = true; refresh.disabled = true;
    try {
      const response = await fetch('/api/administration/report-overview/photo-jobs');
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('Nie udało się odczytać zadań zdjęć.');
      const entries = await response.json();
      if (!Array.isArray(entries)) throw new Error('Niepoprawna odpowiedź serwera.');
      const data = JSON.stringify(entries);
      if (data !== previous || !jobs.hasChildNodes()) { previous = data; allJobs = entries; render(entries); }
      error.hidden = true;
      document.getElementById('photo-history')!.dispatchEvent(new CustomEvent('filippo:report-result', { detail: { active: entries.some((item: any) => ['starting', 'queued', 'running', 'waiting', 'stopping'].includes(item.status)) } }));
    } catch (cause) { error.textContent = (cause as Error).message; error.hidden = false; }
    finally { busy = false; refresh.disabled = false; }
  }
  dialog.addEventListener('close', () => {
    detailRequest++;
    const opener = [...jobs.querySelectorAll<HTMLAnchorElement>('a[data-photo-job-details]')].find((link) => link.dataset.photoJobDetails === openedJobId);
    (opener || refresh).focus();
  });
  refresh.addEventListener('click', () => { void load(); });
  document.getElementById('photo-history')!.addEventListener('filippo:report-load', () => { void load(); });
})();
