(() => {
const jobTabs = document.getElementById("cloze-job-tabs")!;
const jobs = document.getElementById("cloze-jobs")!;
const dialog = document.getElementById('cloze-job-dialog') as HTMLDialogElement;
const dialogItems = document.getElementById('cloze-job-dialog-items')!;
const dialogEmpty = document.getElementById('cloze-job-dialog-empty')!;
let openedJobId = '';
let detailRequest = 0;
const historyRefresh = document.getElementById("cloze-history-refresh") as HTMLButtonElement;
const startGeneration = document.getElementById('cloze-start-generation') as HTMLButtonElement;
const startStatus = document.getElementById('cloze-start-status')!;
let allJobs: any[] = [];
let selectedHistoryStatus = "all";
let historyBusy = false;
let historyRefreshRequested = false;
let historyFailed = false;
async function request(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Błąd ${response.status}`);
  return response.json();
}
function generationProgress(data: any) {
  return data.generation?.processed == null || data.generation?.total == null ? 'Brak zapisanego postępu' : `${data.generation.processed} z ${data.generation.total} znaczeń wymagających ćwiczeń`;
}
function renderHistory() {
  const focusedTab = [...jobTabs.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement);
  const focusedDetails = jobs.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.clozeJobDetails : undefined;
  const focusedInfo = jobs.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.reportInfo : undefined;
  jobTabs.replaceChildren(); jobs.replaceChildren();
  const statuses = ['all', 'running', 'queued', 'waiting', 'ready', 'partial', 'failed'];
  const labels: Record<string, string> = { all: 'Wszystkie', running: 'Generowanie', queued: 'W kolejce', waiting: 'Oczekuje na ćwiczenia z OpenAI', ready: 'Gotowe', partial: 'Zakończone z błędami', failed: 'Przerwane' };
  for (const state of statuses) {
    const button = document.createElement('button'); button.type = 'button';
    const amount = state === 'all' ? allJobs.length : allJobs.filter((item) => item.status === state).length;
    button.textContent = `${labels[state]} (${amount})`;
    button.setAttribute('role', 'tab'); button.setAttribute('aria-selected', String(state === selectedHistoryStatus));
    button.addEventListener('click', () => { selectedHistoryStatus = state; renderHistory(); });
    jobTabs.append(button);
  }
  const table = document.createElement('table'); table.className = 'job-table';
  table.innerHTML = '<thead><tr><th>Identyfikator zadania</th><th>Utworzono</th><th>Stan</th><th>Informacja</th><th></th></tr></thead>';
  const body = document.createElement('tbody');
  const visible = allJobs.filter((item) => selectedHistoryStatus === 'all' || item.status === selectedHistoryStatus);
  for (const item of visible) {
    const row = document.createElement('tr');
    const idCell = document.createElement('td');
    const id = typeof item.id === 'string' ? item.id : '';
    if (id) {
      const link = document.createElement('a'); link.href = '#cloze-job-dialog'; link.className = 'govuk-link';
      link.textContent = id.length > 10 ? `${id.slice(0, 10)}...` : id; link.title = id; link.dataset.clozeJobDetails = id;
      link.setAttribute('aria-haspopup', 'dialog'); link.setAttribute('aria-label', `Pokaż znaczenia zadania ${id}`);
      link.addEventListener('click', event => {
        event.preventDefault(); openedJobId = id; const requestId = ++detailRequest; dialogItems.replaceChildren(); dialogEmpty.hidden = false; dialogEmpty.textContent = 'Wczytywanie…'; dialog.showModal();
        void detail(item).then(data => { if (openedJobId !== id || requestId !== detailRequest || !dialog.open) return; const items = Array.isArray(data.items) ? data.items : []; for (const word of items) { const li = document.createElement('li'); li.textContent = String(word); dialogItems.append(li); } dialogEmpty.textContent = 'Brak znaczeń.'; dialogEmpty.hidden = items.length > 0; }).catch(() => { if (openedJobId === id && requestId === detailRequest && dialog.open) dialogEmpty.textContent = 'Nie udało się odczytać szczegółów.'; });
      });
      idCell.append(link);
    }
    const created = document.createElement('td'); created.textContent = new Date(item.createdAt).toLocaleString('pl-PL');
    const state = document.createElement('td'); state.textContent = labels[item.status] || item.status;
    const note = document.createElement('td'); note.className = 'cloze-job-note';
    const message = async () => {
    const details = { ...item, ...await detail(item), status: item.status };
    const progress = generationProgress(details);
    let noteText = '';
    const failures = Object.entries(details.failures || {}) as Array<[string, string]>;
    const failedMeanings = new Set(failures.map(([key]) => key.split(':')[0]));
    const failedLabels = [...failedMeanings].map((id) => details.failureLabels?.[id] || id);
    const failedSlots = failures.filter(([key]) => /:\d+$/.test(key));
    const withoutExercise = failures.filter(([key]) => !key.includes(':')).map(([id]) => details.failureLabels?.[id] || id);
    if (['queued', 'running', 'waiting'].includes(details.status) && details.failures?.generation) noteText = details.failures.generation;
    else if (details.status === 'partial' && failures.length) {
      const parts: string[] = [];
      if (Number.isInteger(details.generation?.total) && details.generation.processed === details.generation.total) parts.push(`Ćwiczenia dostępne dla ${Math.max(0, details.generation.total - withoutExercise.length)} z ${details.generation.total} znaczeń.`);
      const form = new Intl.PluralRules('pl').select(failedSlots.length);
      if (failedSlots.length) parts.push(`Nie powiodło się ${failedSlots.length} ${form === 'one' ? 'ćwiczenie' : form === 'few' ? 'ćwiczenia' : 'ćwiczeń'}: ${failedLabels.join(', ')}.`);
      if (withoutExercise.length) parts.push(`W tej paczce nie zapisano poprawnego ćwiczenia dla: ${withoutExercise.join(', ')}.`);
      parts.push(failures[0][1]);
      noteText = parts.join(' ');
    } else noteText = failures.length ? `Nie udało się przygotować: ${failedLabels.join(', ')}. ${failures[0][1]}` : details.status === 'failed' ? 'Generowanie zostało przerwane.' : '';
    return [progress, noteText].filter(Boolean).join(' ');
    };
    note.append((window as any).reportInfoButton(message, `exercise:${id}`));
    row.append(idCell, created, state, note, document.createElement('td')); body.append(row);
  }
  if (!visible.length) { const row = document.createElement('tr'); const cell = document.createElement('td'); cell.colSpan = 5; cell.textContent = 'Brak zleceń w tym stanie.'; row.append(cell); body.append(row); }
  table.append(body); jobs.append(table);
  if (focusedTab >= 0) jobTabs.querySelectorAll<HTMLButtonElement>('button')[focusedTab]?.focus();
  else if (focusedDetails) [...jobs.querySelectorAll<HTMLAnchorElement>('[data-cloze-job-details]')].find(link => link.dataset.clozeJobDetails === focusedDetails)?.focus();
  else if (focusedInfo) [...jobs.querySelectorAll<HTMLButtonElement>('[data-report-info]')].find(button => button.dataset.reportInfo === focusedInfo)?.focus();
}
async function detail(item: any) { return request(`/api/administration/report-overview/${item.source === 'batch' ? 'batch' : 'exercise'}/${encodeURIComponent(item.id)}`); }
async function loadHistory(manual = false) {
  if (historyBusy) {
    if (manual) { historyRefreshRequested = true; historyRefresh.disabled = true; historyRefresh.textContent = 'Odświeżanie…'; }
    return;
  }
  historyBusy = true;
  if (manual) { historyRefresh.disabled = true; historyRefresh.textContent = 'Odświeżanie…'; }
  try {
    const updated = await request('/api/administration/report-overview/exercise-jobs');
    if (historyFailed || JSON.stringify(updated) !== JSON.stringify(allJobs) || !jobs.hasChildNodes()) { allJobs = updated; renderHistory(); }
    historyFailed = false;
    document.getElementById('cloze-history')!.dispatchEvent(new CustomEvent('filippo:report-result', { detail: { active: allJobs.some(item => ['starting', 'queued', 'running', 'waiting', 'stopping'].includes(item.status)) } }));
  }
  catch (cause: any) {
    historyFailed = true;
    jobs.textContent = `Nie udało się odczytać stanu generowania: ${cause.message}`;
  }
  finally {
    historyBusy = false;
    if (manual) { historyRefresh.disabled = false; historyRefresh.textContent = 'Odśwież stan'; }
    if (historyRefreshRequested) { historyRefreshRequested = false; void loadHistory(true); }
  }
}
dialog.addEventListener('close', () => {
  detailRequest++;
  const opener = [...jobs.querySelectorAll<HTMLAnchorElement>('[data-cloze-job-details]')].find(link => link.dataset.clozeJobDetails === openedJobId);
  (opener || historyRefresh).focus();
});
historyRefresh.addEventListener("click", () => { void loadHistory(true); });
startGeneration.addEventListener('click', () => { void (async () => {
  startGeneration.disabled = true; startStatus.textContent = 'Zlecanie przygotowania…';
  try {
    const response = await fetch('/api/cloze/generation-jobs/scan', { method: 'POST' });
    if (!response.ok) throw new Error('Nie udało się zlecić przygotowania ćwiczeń.');
    startStatus.textContent = 'Zlecono wyszukanie brakujących ćwiczeń. Przygotowanie może potrwać i działa po zamknięciu strony.';
    void loadHistory(true);
  } catch { startStatus.textContent = 'Nie udało się zlecić przygotowania ćwiczeń. Spróbuj ponownie.'; }
  finally { startGeneration.disabled = false; }
})(); });
document.getElementById('cloze-history')!.addEventListener('filippo:report-load', () => { void loadHistory(); });
})();
