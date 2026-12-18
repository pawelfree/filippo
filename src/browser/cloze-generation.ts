(() => {
const jobTabs = document.getElementById("cloze-job-tabs")!;
const jobs = document.getElementById("cloze-jobs")!;
const dialog = document.getElementById('cloze-job-dialog') as HTMLDialogElement;
const dialogItems = document.getElementById('cloze-job-dialog-items')!;
const dialogEmpty = document.getElementById('cloze-job-dialog-empty')!;
let openedJobId = '';
const historyRefresh = document.getElementById("cloze-history-refresh") as HTMLButtonElement;
let allJobs: any[] = [];
let selectedHistoryStatus = "all";
let historyBusy = false;
let historyRefreshRequested = false;
let historyFailed = false;
const reportOverview = (entries: any[] | null) => document.dispatchEvent(new CustomEvent('filippo:admin-job-status', { detail: { source: 'exercises', jobs: entries?.map(item => ({ status: item.status })) ?? null } }));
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
      link.addEventListener('click', event => { event.preventDefault(); openedJobId = id; dialogItems.replaceChildren(); const items = Array.isArray(item.items) ? item.items : []; for (const word of items) { const li = document.createElement('li'); li.textContent = String(word); dialogItems.append(li); } dialogEmpty.hidden = items.length > 0; dialog.showModal(); });
      idCell.append(link);
    }
    const created = document.createElement('td'); created.textContent = new Date(item.createdAt).toLocaleString('pl-PL');
    const state = document.createElement('td'); state.textContent = labels[item.status] || item.status;
    const progress = generationProgress(item);
    const note = document.createElement('td'); note.className = 'cloze-job-note';
    const failures = Object.entries(item.failures || {}) as Array<[string, string]>;
    const failedMeanings = new Set(failures.map(([key]) => key.split(':')[0]));
    const failedLabels = [...failedMeanings].map((id) => item.failureLabels?.[id] || id);
    const failedSlots = failures.filter(([key]) => /:\d+$/.test(key));
    const withoutExercise = failures.filter(([key]) => !key.includes(':')).map(([id]) => item.failureLabels?.[id] || id);
    if (item.status === 'partial' && failures.length) {
      const parts: string[] = [];
      if (Number.isInteger(item.generation?.total) && item.generation.processed === item.generation.total) parts.push(`Ćwiczenia dostępne dla ${Math.max(0, item.generation.total - withoutExercise.length)} z ${item.generation.total} znaczeń.`);
      const form = new Intl.PluralRules('pl').select(failedSlots.length);
      if (failedSlots.length) parts.push(`Nie powiodło się ${failedSlots.length} ${form === 'one' ? 'ćwiczenie' : form === 'few' ? 'ćwiczenia' : 'ćwiczeń'}: ${failedLabels.join(', ')}.`);
      if (withoutExercise.length) parts.push(`W tej paczce nie zapisano poprawnego ćwiczenia dla: ${withoutExercise.join(', ')}.`);
      parts.push(failures[0][1]);
      note.textContent = parts.join(' ');
    } else note.textContent = failures.length ? `Nie udało się przygotować: ${failedLabels.join(', ')}. ${failures[0][1]}` : item.status === 'failed' ? 'Generowanie zostało przerwane.' : '';
    const message = [progress, note.textContent].filter(Boolean).join(' '); note.textContent = '';
    if (message) note.append((window as any).reportInfoButton(message, `exercise:${id}`));
    row.append(idCell, created, state, note, document.createElement('td')); body.append(row);
  }
  if (!visible.length) { const row = document.createElement('tr'); const cell = document.createElement('td'); cell.colSpan = 5; cell.textContent = 'Brak zleceń w tym stanie.'; row.append(cell); body.append(row); }
  table.append(body); jobs.append(table);
  if (focusedTab >= 0) jobTabs.querySelectorAll<HTMLButtonElement>('button')[focusedTab]?.focus();
  else if (focusedDetails) [...jobs.querySelectorAll<HTMLAnchorElement>('[data-cloze-job-details]')].find(link => link.dataset.clozeJobDetails === focusedDetails)?.focus();
  else if (focusedInfo) [...jobs.querySelectorAll<HTMLButtonElement>('[data-report-info]')].find(button => button.dataset.reportInfo === focusedInfo)?.focus();
}
async function loadHistory(manual = false) {
  if (historyBusy) {
    if (manual) { historyRefreshRequested = true; historyRefresh.disabled = true; historyRefresh.textContent = 'Odświeżanie…'; }
    return;
  }
  historyBusy = true;
  if (manual) { historyRefresh.disabled = true; historyRefresh.textContent = 'Odświeżanie…'; }
  try {
    const updated = await request('/api/cloze/generation-jobs');
    if (historyFailed || JSON.stringify(updated) !== JSON.stringify(allJobs) || !jobs.hasChildNodes()) { allJobs = updated; renderHistory(); }
    historyFailed = false;
    reportOverview(allJobs);
  }
  catch (cause: any) {
    historyFailed = true;
    reportOverview(null);
    jobs.textContent = `Nie udało się odczytać stanu generowania: ${cause.message}`;
  }
  finally {
    historyBusy = false;
    if (manual) { historyRefresh.disabled = false; historyRefresh.textContent = 'Odśwież stan'; }
    if (historyRefreshRequested) { historyRefreshRequested = false; void loadHistory(true); }
  }
}
dialog.addEventListener('close', () => {
  const opener = [...jobs.querySelectorAll<HTMLAnchorElement>('[data-cloze-job-details]')].find(link => link.dataset.clozeJobDetails === openedJobId);
  (opener || historyRefresh).focus();
});
historyRefresh.addEventListener("click", () => { void loadHistory(true); });
window.setInterval(() => { if (!document.hidden) void loadHistory(); }, 10_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) void loadHistory(); });
void loadHistory();
})();
