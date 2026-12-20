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
  if (new URLSearchParams(location.search).get('view') !== 'settings') void loadAvailability();
})();
