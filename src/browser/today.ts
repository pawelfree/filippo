(() => {
  const status = document.getElementById('today-status')!;
  const error = document.getElementById('today-error')!;
  const retry = document.getElementById('today-retry') as HTMLButtonElement;
  const review = document.getElementById('today-review') as HTMLAnchorElement;
  const learnNew = document.getElementById('today-new') as HTMLAnchorElement;
  const add = document.getElementById('today-add') as HTMLAnchorElement;
  const blocked = document.getElementById('today-blocked')!;
  let dueTimer: number | undefined;
  let requestNumber = 0;

  async function get(url: string) {
    const response = await fetch(url);
    if (!response.ok) {
      const failure = new Error(`Odczyt nie powiódł się (${response.status}).`) as Error & { status?: number };
      failure.status = response.status;
      throw failure;
    }
    if (url === '/api/today' && !response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
      throw new Error('Serwer działa w starszej wersji. Uruchom ponownie serwer aplikacji i odśwież stronę.');
    }
    return response.json();
  }

  async function load(background = false) {
    const requestId = ++requestNumber;
    if (!background) {
      status.textContent = 'Sprawdzanie stanu nauki…';
      error.hidden = true; retry.hidden = true; review.hidden = true; learnNew.hidden = true;
      document.getElementById('today-due')!.textContent = '—';
      document.getElementById('today-total-new')!.textContent = '—';
    }
    try {
      const overview = await get('/api/today');
      if (![overview.dueCount, overview.newCount].every((n) => Number.isInteger(n) && n >= 0)) throw new Error('Otrzymano nieprawidłowe liczniki.');
      const currentId = localStorage.getItem('filippo.cloze.assignment');
      const savedMode = localStorage.getItem('filippo.cloze.mode');
      const saved = { review: localStorage.getItem('filippo.cloze.assignment.review'), new: localStorage.getItem('filippo.cloze.assignment.new') };
      const ids = [...new Set([saved.review, saved.new, currentId, overview.activeAssignment?.id].filter(Boolean))] as string[];
      const results = await Promise.all(ids.map(async (id) => {
        try { return { id, assignment: await get(`/api/cloze/assignments/${encodeURIComponent(id)}`) }; }
        catch (cause: any) { if (cause.status === 404) return null; throw cause; }
      }));
      if (requestId !== requestNumber) return;
      const resumable = { review: false, new: false };
      for (const result of results) {
        if (!result || result.assignment.finished) continue;
        const { id, assignment } = result;
        const kind = assignment.current?.kind || (id === overview.activeAssignment?.id ? overview.activeAssignment?.kind : null);
        const mode = kind === 'due' ? 'review' : kind === 'new' ? 'new' : id === saved.review ? 'review' : id === saved.new ? 'new' : id === currentId ? savedMode : null;
        if ((mode === 'review' || mode === 'new') && !resumable[mode]) {
          resumable[mode] = true; localStorage.setItem(`filippo.cloze.assignment.${mode}`, id);
        }
      }
      document.getElementById('today-due')!.textContent = String(overview.dueCount);
      document.getElementById('today-total-new')!.textContent = String(overview.newCount);
      review.hidden = overview.dueCount === 0 && !resumable.review;
      learnNew.hidden = overview.newCount === 0 && !resumable.new;
      const empty = review.hidden && learnNew.hidden && overview.vocabularyCount === 0;
      add.hidden = !empty;
      blocked.hidden = !review.hidden || !learnNew.hidden || !overview.blockedCount;
      status.textContent = empty ? 'Dodaj pierwsze słowa i wyrażenia, aby rozpocząć naukę.' : review.hidden && learnNew.hidden ? (overview.blockedCount ? 'Brak dostępnych ćwiczeń do nauki.' : 'Na teraz wszystko gotowe.') : '';
      if (overview.nextDueAt) status.textContent += ` Następna powtórka: ${new Date(overview.nextDueAt).toLocaleString('pl-PL')}.`;
      if (overview.daily) {
        const daily = overview.daily;
        document.getElementById('today-daily-progress')!.textContent = `${daily.completed} / ${daily.total}`;
        const bar = document.getElementById('today-daily-bar') as HTMLProgressElement;
        bar.max = Math.max(1, daily.total); bar.value = daily.completed;
        document.getElementById('today-streak')!.textContent = `${daily.currentStreak} / ${daily.longestStreak}`;
        document.getElementById('daily-history-note')!.textContent = daily.historyIncomplete ? 'Brakuje danych z części dni, więc serie mogą być niepełne.' : '';
        document.getElementById('daily-plan-note')!.textContent = daily.target > daily.total
          ? `W dzisiejszej paczce jest ${daily.total} z zaplanowanych ${daily.target} nowych znaczeń.${daily.total ? ' Wykonanie całej paczki zalicza dzień do serii.' : ' Dzień bez dostępnych znaczeń nie przerywa serii.'}` : '';
      }
      error.hidden = true; retry.hidden = true;
      if (dueTimer !== undefined) window.clearTimeout(dueTimer);
      dueTimer = undefined;
      const dueTime = overview.nextDueAt ? new Date(overview.nextDueAt).getTime() : NaN;
      if (Number.isFinite(dueTime) && dueTime > Date.now()) dueTimer = window.setTimeout(() => { dueTimer = undefined; void load(true); }, Math.min(2147483647, Math.max(1000, dueTime - Date.now())));
    } catch (cause: any) {
      if (requestId !== requestNumber) return;
      if (!background) status.textContent = 'Nie udało się sprawdzić stanu nauki.';
      error.textContent = cause instanceof Error ? cause.message : 'Spróbuj ponownie.';
      error.hidden = false; retry.hidden = false;
    }
  }
  retry.addEventListener('click', () => { void load(); });
  window.setInterval(() => { void load(true); }, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void load(true); });
  void load();
})();
