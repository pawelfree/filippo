(() => {
  const coverage = document.getElementById('verify-exercise-coverage') as HTMLButtonElement;
  if (coverage.closest<HTMLElement>('[data-admin-view]')?.hidden) return;
  const quality = document.getElementById('verify-exercise-quality') as HTMLButtonElement;
  const stop = document.getElementById('stop-exercise-quality') as HTMLButtonElement;
  const result = document.getElementById('exercise-verification-result')!;
  const error = document.getElementById('exercise-verification-error')!;
  const unresolved = document.getElementById('exercise-unresolved')!;
  const historyDetails = document.getElementById('verification-history-details') as HTMLDetailsElement;
  const history = document.getElementById('verification-history')!;
  const base = '/api/administration/verifications/exercise-quality';
  let busy = false;
  let jobPoll: ReturnType<typeof setTimeout> | undefined;
  let readingJob = false;
  let jobRefreshRequested = false;
  const activeItems = new Map<string, string>();
  let latestRefresh = 0;
  let qualityView = true;
  const reportOverview = (job: any | null, failed = false) => document.dispatchEvent(new CustomEvent('filippo:admin-job-status', { detail: { source: 'verification', jobs: failed ? null : job ? [{ status: job.status }] : [] } }));
  const element = <K extends keyof HTMLElementTagNameMap>(tag: K, text = ''): HTMLElementTagNameMap[K] => { const node = document.createElement(tag); node.textContent = text; return node; };
  const clearError = () => { error.hidden = true; error.textContent = ''; };
  const showError = (cause: unknown) => { error.textContent = (cause as Error).message; error.hidden = false; };
  const lock = (value: boolean) => { busy = value; coverage.disabled = value; quality.disabled = value; };
  async function request(url: string, options?: RequestInit) {
    const response = await fetch(url, options);
    if (!response.ok) {
      let message = `Błąd ${response.status}`;
      try { const body = await response.json(); if (typeof body.message === 'string') message = body.message; } catch {}
      throw new Error(message);
    }
    return response.json();
  }
  const post = (url: string, data: unknown) => request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  async function refreshHistory() {
    try {
      const jobs = await request(`${base}/jobs`);
      const list = element('ul'); list.className = 'govuk-list govuk-list--bullet';
      const statuses: Record<string, string> = { queued: 'oczekuje', running: 'w toku', stopping: 'zatrzymywanie', stopped: 'zatrzymana', ready: 'zakończona', failed: 'błąd' };
      for (const job of jobs) {
        const origin = job.origin === 'automatic' ? 'automatycznie' : job.origin === 'manual' ? 'ręcznie' : 'nieznany sposób';
        const date = new Date(job.createdAt).toLocaleString('pl-PL');
        list.append(element('li', `${date} — ${origin} — ${statuses[job.status] || job.status}${job.error ? `: ${job.error}` : ''}`));
      }
      history.replaceChildren(jobs.length ? list : element('p', 'Brak weryfikacji.'));
    } catch { history.textContent = 'Nie udało się odczytać historii weryfikacji.'; }
  }
  historyDetails.addEventListener('toggle', () => { if (historyDetails.open) void refreshHistory(); });
  coverage.addEventListener('click', () => { void (async () => {
    if (busy) return;
    qualityView = false;
    latestRefresh++;
    lock(true); clearError(); result.textContent = 'Sprawdzanie…';
    try {
      const data = await request('/api/administration/verifications/exercise-coverage');
      result.replaceChildren(element('p', `Sprawdzono ${data.checkedItems} słów i wyrażeń oraz ${data.checkedMeanings} znaczeń. Bez poprawnego ćwiczenia: ${data.missingItems} słów i wyrażeń, ${data.missingMeanings} znaczeń.`));
      if (data.missing?.length) {
        const list = element('ul'); list.className = 'govuk-list govuk-list--bullet';
        for (const sense of data.missing) list.append(element('li', `${sense.lexicalItem} — ${sense.definition}: ${sense.reason === 'no_exercises' ? 'nie wygenerowano ćwiczeń' : 'brak poprawnych ćwiczeń'}.`));
        result.append(list);
      } else result.append(element('p', 'Wszystkie znaczenia mają co najmniej jedno poprawne ćwiczenie.'));
    } catch (cause) { result.textContent = ''; showError(cause); } finally { lock(false); }
  })(); });
  const oldSentences = (json: string) => {
    try {
      const content = JSON.parse(json);
      const italian = Object.values(content.answer_keys || {}).map((answer: any) => content.prompt.map((part: any) => 'text' in part ? part.text : answer.fragments[part.gap_id]).join('')).join(' / ');
      return `${italian} — ${content.sentence_pl || ''}`;
    } catch { return 'Nieczytelna poprzednia treść.'; }
  };
  function render(data: any, label = 'Wyniki weryfikacji', showSummary = true) {
    const allFindings = [...data.invalid, ...data.findings];
    const findings = allFindings.filter((item: any) => item.attempts >= 3);
    const pending = data.ids.length + allFindings.length - findings.length;
    if (showSummary) result.replaceChildren(element('p', `${label}: ${pending} oczekujących na sprawdzenie lub poprawę, ${findings.length} do decyzji (łącznie ${data.total} ćwiczeń).`));
    unresolved.replaceChildren();
    if (!findings.length) unresolved.append(element('p', 'Brak ćwiczeń wymagających uwagi.'));
    if (findings.length) {
      const table = element('table'); table.className = 'govuk-table';
      const head = element('thead'); head.className = 'govuk-table__head'; const hr = element('tr'); hr.className = 'govuk-table__row';
      for (const heading of ['Słowo i znaczenie', 'Ćwiczenie', 'Uwaga', 'Decyzja']) { const th = element('th', heading); th.className = 'govuk-table__header'; th.scope = 'col'; hr.append(th); } head.append(hr); table.append(head);
      const body = element('tbody'); body.className = 'govuk-table__body';
      for (const item of findings) {
        const row = element('tr'); row.className = 'govuk-table__row';
        const cell = (label: string, content = '') => { const td = element('td'); td.className = 'govuk-table__cell'; const title = element('span', label); title.className = 'exercise-verification-cell-label'; title.setAttribute('aria-hidden', 'true'); td.append(title, document.createTextNode(content)); row.append(td); return td; };
        cell('Słowo i znaczenie', `${item.lexicalItem} — ${item.definition}`);
        const exercise = cell('Ćwiczenie', `${(item.sentences_it || []).join(' / ')} — ${item.sentence_pl || ''}`);
        if (item.previous) exercise.append(element('p', `Przed poprawą: ${oldSentences(item.previous)}`));
        cell('Uwaga', item.explanation);
        const actions = cell('Decyzja');
        const actionGroup = element('div'); actionGroup.className = 'exercise-verification-actions'; actions.append(actionGroup);
        const button = (label: string, action: string, disabled = false) => {
          const node = element('button', label);
          node.type = 'button'; node.disabled = disabled || activeItems.has(item.id);
          node.addEventListener('click', () => { void act(item, action, actionGroup); }); actionGroup.append(node);
        };
        button('Jest dobrze', 'accept', !item.structurallyValid);
        button('Usuń ćwiczenie', 'delete');
        if (!item.structurallyValid) actions.append(element('p', 'Błędna struktura uniemożliwia ręczną akceptację; usuń ćwiczenie.'));
        body.append(row);
      }
      table.append(body); unresolved.append(table);
    }

  }
  async function refresh(label?: string) {
    const sequence = ++latestRefresh;
    const data = await request(base);
    if (sequence === latestRefresh) render(data, label, qualityView);
    return data;
  }
  async function act(item: any, action: string, group: HTMLElement) {
    if (activeItems.has(item.id)) return;
    if (action === 'delete' && !window.confirm(`Usunąć ćwiczenie dla „${item.lexicalItem}”? Historia odpowiedzi zostanie zachowana.`)) return;
    activeItems.set(item.id, action); clearError();
    for (const button of group.querySelectorAll('button')) {
      button.disabled = true;
    }
    try {
      await post(`${base}/${encodeURIComponent(item.id)}/${action}`, { hash: item.hash });
      await refresh();
    } catch (cause) { try { await refresh(); } catch {} showError(cause); }
    finally { activeItems.delete(item.id); try { await refresh(); } catch {} }
  }
  async function syncJob() {
    if (readingJob) { jobRefreshRequested = true; return; }
    readingJob = true;
    try {
      const job = await request(`${base}/job`);
      reportOverview(job);
      const active = job && ['queued', 'running', 'stopping'].includes(job.status);
      lock(!!active); stop.hidden = !active; stop.disabled = job?.status === 'stopping';
      stop.textContent = job?.status === 'stopping' ? 'Zatrzymywanie po bieżącym kroku…' : 'Zatrzymaj po bieżącym kroku';
      await refresh(active ? 'Weryfikacja w toku' : job?.status === 'stopped' ? 'Zatrzymano weryfikację' : job?.status === 'ready' ? 'Weryfikacja zakończona' : 'Wyniki weryfikacji');
      if (job?.status === 'failed') showError(new Error(job.error || 'Nie udało się zakończyć weryfikacji.'));
      if (historyDetails.open) void refreshHistory();
    } catch (cause) { reportOverview(null, true); showError(cause); }
    finally {
      readingJob = false;
      if (jobPoll) clearTimeout(jobPoll);
      if (jobRefreshRequested) { jobRefreshRequested = false; void syncJob(); }
      else jobPoll = setTimeout(() => { if (!document.hidden) void syncJob(); }, 5000);
    }
  }
  stop.addEventListener('click', () => { void (async () => {
    stop.disabled = true; stop.textContent = 'Zatrzymywanie po bieżącym kroku…';
    try { await post(`${base}/job/stop`, {}); await syncJob(); } catch (cause) { showError(cause); stop.disabled = false; }
  })(); });
  quality.addEventListener('click', () => { void (async () => {
    if (busy) return;
    qualityView = true;
    lock(true); clearError(); result.textContent = 'Uruchamianie weryfikacji…';
    try {
      await post(`${base}/job/start`, {});
      await syncJob();
    } catch (cause) { lock(false); showError(cause); }
  })(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void syncJob(); });
  void syncJob();
})();
