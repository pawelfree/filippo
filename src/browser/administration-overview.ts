(() => {
  type Source = 'meanings' | 'exercises' | 'photos' | 'verification';
  const active = new Set(['starting', 'queued', 'running', 'waiting', 'stopping']);
  const errors = new Set(['failed', 'partial']);
  const nodes: Record<Source, HTMLElement> = {
    meanings: document.getElementById('admin-overview-meanings')!,
    exercises: document.getElementById('admin-overview-exercises')!,
    photos: document.getElementById('admin-overview-photos')!,
    verification: document.getElementById('admin-overview-verification')!,
  };
  document.addEventListener('filippo:admin-job-status', (event: Event) => {
    const detail = (event as CustomEvent<{ source: Source; jobs: Array<{ status?: string }> | null }>).detail;
    if (!detail || !(detail.source in nodes) || !nodes[detail.source]) return;
    const message = detail.jobs === null ? 'Nie udało się odczytać stanu.' :
      `W toku: ${detail.jobs.filter(job => active.has(job.status || '')).length}. Błędy: ${detail.jobs.filter(job => errors.has(job.status || '')).length}.`;
    if (nodes[detail.source].textContent !== message) nodes[detail.source].textContent = message;
  });
  const availability = document.getElementById('exercise-availability-status');
  const refresh = document.getElementById('exercise-availability-refresh') as HTMLButtonElement | null;
  let requestNumber = 0;
  async function loadAvailability() {
    if (!availability || !refresh) return;
    const requestId = ++requestNumber;
    refresh.disabled = true;
    try {
      const response = await fetch('/api/study/overview');
      if (!response.ok) throw new Error('Odczyt nie powiódł się.');
      const data = await response.json();
      if (data.blockedCount !== undefined && (!Number.isInteger(data.blockedCount) || data.blockedCount < 0)) throw new Error('Niepoprawna liczba.');
      if (requestId === requestNumber) availability.textContent = `Znaczenia oczekujące na dostępne ćwiczenia: ${data.blockedCount ?? 0}.`;
    } catch {
      if (requestId === requestNumber) availability.textContent = 'Nie udało się odczytać dostępności ćwiczeń.';
    } finally { if (requestId === requestNumber) refresh.disabled = false; }
  }
  refresh?.addEventListener('click', () => { void loadAvailability(); });
  document.getElementById('exercise-availability')?.addEventListener('filippo:report-load', () => { void loadAvailability(); });

  const overview = document.querySelector<HTMLElement>('.admin-overview');
  if (!overview || overview.hidden) return;
  const overviewRefresh = document.getElementById('admin-overview-refresh') as HTMLButtonElement;
  const updated = document.getElementById('admin-overview-updated')!;
  let overviewBusy = false;
  async function loadOverview() {
    if (overviewBusy) return;
    overviewBusy = true; overviewRefresh.disabled = true;
    try {
      const response = await fetch('/api/administration/report-overview');
      if (!response.ok) throw new Error('Błąd odczytu');
      const data = await response.json();
      for (const source of Object.keys(nodes) as Source[]) {
        const value = data[source];
        nodes[source].textContent = value && Number.isInteger(value.active) && Number.isInteger(value.errors) ? `W toku: ${value.active}. Błędy: ${value.errors}.` : 'Nie udało się odczytać stanu.';
      }
      updated.textContent = `Ostatni odczyt: ${new Date().toLocaleString('pl-PL')}.`;
    } catch {
      for (const source of Object.keys(nodes) as Source[]) document.dispatchEvent(new CustomEvent('filippo:admin-job-status', { detail: { source, jobs: null } }));
      updated.textContent = 'Nie udało się odświeżyć podsumowania.';
    } finally { overviewBusy = false; overviewRefresh.disabled = false; }
  }
  overviewRefresh.addEventListener('click', () => { void loadOverview(); });
  void loadOverview();

  const panels = [...document.querySelectorAll<HTMLDetailsElement>('[data-report-panel]')];
  for (const panel of panels) {
    const section = panel.closest<HTMLElement>('section')!;
    const track = panel.querySelector<HTMLButtonElement>('[data-track-report]');
    const trackStatus = panel.querySelector<HTMLElement>('[data-track-status]');
    let timer: ReturnType<typeof setInterval> | undefined;
    const stop = (message = '') => {
      if (timer) clearInterval(timer);
      timer = undefined;
      if (track) { track.setAttribute('aria-pressed', 'false'); track.textContent = 'Śledź postęp'; }
      if (trackStatus) trackStatus.textContent = message;
    };
    const load = () => section.dispatchEvent(new Event('filippo:report-load'));
    panel.addEventListener('toggle', () => {
      if (!panel.open) { stop(); return; }
      for (const other of panels) if (other !== panel && other.open) { other.open = false; other.dispatchEvent(new Event('filippo:report-close')); }
      load();
    });
    panel.addEventListener('filippo:report-close', () => stop());
    track?.addEventListener('click', () => {
      if (timer) { stop('Śledzenie wyłączone.'); return; }
      track.setAttribute('aria-pressed', 'true'); track.textContent = 'Wyłącz śledzenie';
      if (trackStatus) trackStatus.textContent = 'Śledzenie włączone.';
      timer = setInterval(() => { if (panel.open && !document.hidden) load(); }, 10000);
      load();
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && timer && panel.open) load(); });
    section.addEventListener('filippo:report-result', event => {
      if (timer && !(event as CustomEvent<{ active: boolean }>).detail.active) stop('Brak zadań w toku. Śledzenie wyłączone.');
    });
  }
  function openTarget() {
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    const panel = target?.matches('[data-report-panel]') ? target as HTMLDetailsElement : target?.querySelector<HTMLDetailsElement>('[data-report-panel]') || target?.closest<HTMLDetailsElement>('[data-report-panel]');
    if (panel) panel.open = true;
  }
  document.addEventListener('click', event => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    const target = link && document.getElementById(link.hash.slice(1));
    const panel = target?.querySelector<HTMLDetailsElement>('[data-report-panel]');
    if (panel) panel.open = true;
  });
  window.addEventListener('hashchange', openTarget);
  openTarget();
})();
