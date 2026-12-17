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
})();
