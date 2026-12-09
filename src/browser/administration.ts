(() => {
  const resetStudy = document.getElementById('admin-reset-study') as HTMLButtonElement;
  const resetUsage = document.getElementById('admin-reset-cloze-usage') as HTMLButtonElement;
  const retry = document.getElementById('admin-retry-study') as HTMLButtonElement;
  const status = document.getElementById('admin-status')!;
  const error = document.getElementById('admin-error')!;
  const pendingKey = 'filippo.study.pendingAttempt';
  let busy = false;

  function setError(message: string) { error.textContent = message; error.hidden = !message; }
  function refreshControls() {
    const pending = localStorage.getItem(pendingKey);
    resetStudy.disabled = busy;
    resetUsage.disabled = busy || !!pending;
    retry.hidden = !pending;
    retry.disabled = busy;
    if (pending && !busy) status.textContent = 'Poprzednia ocena oczekuje na zapis. Możesz ją ponowić lub wyczyścić postęp.';
  }
  async function post(url: string, body?: unknown) {
    const response = await fetch(url, { method: 'POST', ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) });
    const data = await response.json();
    if (!response.ok) throw new Error(typeof data.message === 'string' ? data.message : `Błąd ${response.status}`);
    return data;
  }
  async function perform(action: () => Promise<void>) {
    if (busy) return;
    busy = true; setError(''); refreshControls();
    try { await action(); } catch (cause: any) { setError(cause?.message || 'Operacja nie powiodła się.'); }
    finally { busy = false; refreshControls(); }
  }
  resetStudy.addEventListener('click', () => {
    if (busy || !window.confirm('Usunąć cały postęp nauki, historię ocen, rozpoczęte ćwiczenia i terminy powtórek? Zapisane znaczenia i profil gramatyczny pozostaną.')) return;
    void perform(async () => {
      await post('/api/study/reset');
      localStorage.removeItem(pendingKey);
      localStorage.removeItem('filippo.study.started');
      status.textContent = 'Postęp nauki został wyczyszczony. Wszystkie znaczenia są ponownie nowe.';
    });
  });
  resetUsage.addEventListener('click', () => {
    if (busy || localStorage.getItem(pendingKey) || !window.confirm('Oznaczyć wszystkie ćwiczenia cloze jako niewykorzystane? Oceny FSRS, odpowiedzi i zapisane ćwiczenia pozostaną.')) return;
    void perform(async () => {
      await post('/api/cloze/exercise-usage/reset');
      status.textContent = 'Ćwiczenia cloze są ponownie dostępne. Oceny i odpowiedzi pozostały zapisane.';
    });
  });
  retry.addEventListener('click', () => {
    void perform(async () => {
      const saved = localStorage.getItem(pendingKey);
      if (!saved) return;
      let payload: unknown;
      try { payload = JSON.parse(saved); } catch { throw new Error('Zapisana ocena jest nieczytelna i nie została wysłana.'); }
      await post('/api/study/attempts', payload);
      if (localStorage.getItem(pendingKey) === saved) localStorage.removeItem(pendingKey);
      status.textContent = 'Poprzednia ocena została zapisana.';
    });
  });
  window.addEventListener('storage', refreshControls);
  refreshControls();
})();
