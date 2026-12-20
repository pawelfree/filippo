(() => {
  const status = document.getElementById('today-status')!;
  const error = document.getElementById('today-error')!;
  const retry = document.getElementById('today-retry') as HTMLButtonElement;
  const actions = document.getElementById('today-actions')!;
  const primary = document.getElementById('today-primary') as HTMLAnchorElement;
  const add = document.getElementById('today-add') as HTMLAnchorElement;
  const counters = {
    due: document.getElementById('today-due')!,
    fresh: document.getElementById('today-new')!,
  };
  const planForm = document.getElementById('daily-plan-form') as HTMLFormElement;
  const planLimit = document.getElementById('daily-plan-limit') as HTMLInputElement;
  const planMessage = document.getElementById('daily-plan-message')!;
  let planEdited = false;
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
      error.hidden = true; retry.hidden = true; actions.hidden = true;
      for (const counter of Object.values(counters)) counter.textContent = '—';
    }
    try {
      const overview = await get('/api/today');
      if (![overview.dueCount, overview.newCount].every((n) => Number.isInteger(n) && n >= 0)) throw new Error('Otrzymano nieprawidłowe liczniki.');
      let id = localStorage.getItem('filippo.cloze.assignment');
      let resumable = false;
      let staleAssignment = false;
      if (id) {
        try {
          const assignment = await get(`/api/cloze/assignments/${encodeURIComponent(id)}`);
          resumable = ['queued', 'running', 'failed'].includes(assignment.status) || (assignment.status === 'ready' && !assignment.finished);
        } catch (cause: any) {
          if (cause.status === 404) staleAssignment = true; else throw cause;
        }
      }
      if (requestId !== requestNumber) return;
      const active = overview.activeAssignment;
      if (active && typeof active.id === 'string') { id = active.id; resumable = true; }
      const availableReview = overview.dueCount > 0;
      const availableNew = overview.newCount > 0;
      let empty = false;
      if (!resumable && !availableReview && !availableNew && !overview.nextDueAt) {
        if (!Number.isInteger(overview.vocabularyCount) || overview.vocabularyCount < 0) throw new Error('Otrzymano nieprawidłową liczbę znaczeń.');
        empty = overview.vocabularyCount === 0;
      }
      counters.due.textContent = String(overview.dueCount);
      counters.fresh.textContent = String(overview.newCount);
      if (overview.daily) {
        const daily = overview.daily;
        document.getElementById('today-daily-progress')!.textContent = `${daily.completed} / ${daily.total}`;
        document.getElementById('today-daily-target')!.textContent = String(daily.target);
        document.getElementById('today-streak')!.textContent = String(daily.currentStreak);
        document.getElementById('today-longest-streak')!.textContent = String(daily.longestStreak);
        document.getElementById('daily-history-note')!.textContent = daily.historyIncomplete ? 'Brakuje danych z części dni, więc serie mogą być niepełne.' : '';
        document.getElementById('daily-plan-note')!.textContent = daily.target > daily.total
          ? `W dzisiejszej paczce jest ${daily.total} z zaplanowanych ${daily.target} nowych znaczeń.${daily.total ? ' Wykonanie całej paczki zalicza dzień do serii.' : ' Dzień bez dostępnych znaczeń nie przerywa serii.'}` : '';
        if (!planEdited) planLimit.value = String(daily.dailyLimit);
      }
      primary.hidden = !resumable && !availableReview && !availableNew;
      primary.textContent = resumable ? 'Kontynuuj naukę' : availableReview ? 'Powtórz teraz' : 'Ucz się nowych';
      primary.href = resumable && id ? `/cloze.html?resume=${encodeURIComponent(id)}` : availableReview ? '/cloze.html?start=review' : '/cloze.html?start=new';
      add.hidden = !empty;
      if (resumable) status.textContent = 'Możesz kontynuować naukę.';
      else if (availableReview) status.textContent = 'Czekają na Ciebie powtórki.';
      else if (availableNew) status.textContent = 'Możesz rozpocząć naukę nowych znaczeń.';
      else if (empty) status.textContent = 'Dodaj pierwsze słowa i wyrażenia, aby rozpocząć naukę.';
      else status.textContent = 'Na teraz wszystko gotowe.';
      if (overview.nextDueAt) status.textContent += ` Następna powtórka: ${new Date(overview.nextDueAt).toLocaleString('pl-PL')}.`;
      if (staleAssignment) status.textContent += ' Poprzednie ćwiczenie nie jest już dostępne.';
      error.hidden = true; retry.hidden = true;
      actions.hidden = false;
      if (dueTimer !== undefined) window.clearTimeout(dueTimer);
      dueTimer = undefined;
      const dueTime = overview.nextDueAt ? new Date(overview.nextDueAt).getTime() : NaN;
      if (Number.isFinite(dueTime) && dueTime > Date.now()) {
        const delay = Math.min(2147483647, Math.max(1000, dueTime - Date.now()));
        dueTimer = window.setTimeout(() => { dueTimer = undefined; void load(true); }, delay);
      }
    } catch (cause: any) {
      if (requestId !== requestNumber) return;
      if (!background) status.textContent = 'Nie udało się sprawdzić stanu nauki.';
      error.textContent = cause instanceof Error ? cause.message : 'Spróbuj ponownie.';
      error.hidden = false; retry.hidden = false;
    }
  }

  retry.addEventListener('click', () => { void load(); });
  planLimit.addEventListener('input', () => { planEdited = true; });
  planForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!planForm.reportValidity()) return;
    try {
      const response = await fetch('/api/study/daily-settings', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dailyLimit: Number(planLimit.value) }) });
      if (!response.ok) throw new Error('Nie udało się zapisać ustawienia. Spróbuj ponownie.');
      const saved = await response.json();
      planLimit.value = String(saved.dailyLimit); planEdited = false;
      planMessage.textContent = 'Zapisano. Nowa liczba obowiązuje od jutra.';
    } catch (cause) { planMessage.textContent = cause instanceof Error ? cause.message : 'Nie udało się zapisać ustawienia.'; }
  });
  window.setInterval(() => { void load(true); }, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void load(true); });
  void load();
})();
