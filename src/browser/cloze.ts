(() => {
const startPanel = document.getElementById('cloze-start')!;
const sessionPanel = document.getElementById('cloze-session')!;
const startForm = document.getElementById('cloze-start-form') as HTMLFormElement;
const count = document.getElementById('cloze-count') as HTMLInputElement;
const startSubmit = document.getElementById('cloze-start-submit') as HTMLButtonElement;
const reviewStart = document.getElementById('cloze-review-start') as HTMLButtonElement;
const overviewNote = document.getElementById('cloze-overview-note')!;
const answerForm = document.getElementById('cloze-answer-form') as HTMLFormElement;
const submit = document.getElementById('cloze-submit') as HTMLButtonElement;
const card = document.getElementById('cloze-card')!;
const polish = document.getElementById('cloze-polish')!;
const prompt = document.getElementById('cloze-prompt')!;
const progress = document.getElementById('cloze-progress')!;
const generation = document.getElementById('cloze-generation')!;
const failures = document.getElementById('cloze-failures')!;
const status = document.getElementById('cloze-status')!;
const error = document.getElementById('cloze-error')!;
const newButton = document.getElementById('cloze-new') as HTMLButtonElement;
const generationRetry = document.getElementById('cloze-generation-retry') as HTMLButtonElement;
const retry = document.getElementById('cloze-retry') as HTMLButtonElement;
const completion = document.getElementById('cloze-completion')!;
const returnHome = document.getElementById('cloze-return')!;
const discardPending = document.getElementById('cloze-discard-pending') as HTMLButtonElement;
const feedbackPanel = document.getElementById('cloze-feedback')!;
const solution = document.getElementById('cloze-solution')!;
const rating = document.getElementById('cloze-rating')!;
const ratings = document.getElementById('cloze-ratings')!;
const sessionKey = 'filippo.cloze.session';
const pendingKey = 'filippo.cloze.pending';
const feedbackKey = 'filippo.cloze.feedback';
const draftKey = 'filippo.cloze.draft';
let draft: any = null;
try { draft = JSON.parse(localStorage.getItem(draftKey) || 'null'); } catch { localStorage.removeItem(draftKey); }
if (typeof draft?.sessionId === 'string' && !localStorage.getItem(`${draftKey}.${draft.sessionId}`)) localStorage.setItem(`${draftKey}.${draft.sessionId}`, JSON.stringify(draft));
let sessionId = localStorage.getItem(sessionKey);
let pending: any = null;
try { pending = JSON.parse(localStorage.getItem(pendingKey) || 'null'); } catch { localStorage.removeItem(pendingKey); }
let feedback: any = null;
try { feedback = JSON.parse(localStorage.getItem(feedbackKey) || 'null'); } catch { localStorage.removeItem(feedbackKey); }
let busy = false;
let generationPending = false;
let timer: number | undefined;
let current: any = null;
let overviewRequest = 0;
let availableReview = false;
let availableNew = false;

function setError(message: string) { error.textContent = message; error.hidden = !message; }
function setStatus(message: string) { status.textContent = message; }
function setBusy(value: boolean) { busy = value; submit.disabled = value || !!pending; for (const input of prompt.querySelectorAll<HTMLInputElement>('input')) input.disabled = value || !!pending || draft?.stage === 'rating'; retry.hidden = !pending || !pending.sessionId || pending.sessionId !== sessionId; retry.disabled = value; discardPending.hidden = !pending || (!!pending.sessionId && pending.sessionId === sessionId); discardPending.disabled = value; newButton.disabled = value || !!pending || generationPending; newButton.textContent = generationPending ? 'Poczekaj' : 'Nowa sesja'; generationRetry.disabled = value; reviewStart.disabled = value || !!pending || generationPending || !availableReview; startSubmit.disabled = value || !!pending || generationPending || !availableNew; }
async function loadOverview() {
  const requestNumber = ++overviewRequest;
  try {
    const data = await request('/api/study/overview');
    if (requestNumber !== overviewRequest) return;
    document.getElementById('cloze-overview-due')!.textContent = String(data.dueCount);
    document.getElementById('cloze-overview-reinforcement')!.textContent = String(data.reinforcementCount);
    document.getElementById('cloze-overview-new')!.textContent = String(data.newCount);
    document.getElementById('cloze-session-due')!.textContent = String(data.dueCount);
    document.getElementById('cloze-session-reinforcement')!.textContent = String(data.reinforcementCount);
    document.getElementById('cloze-session-new')!.textContent = String(data.newCount);
    availableReview = data.dueCount + data.reinforcementCount > 0;
    availableNew = data.newCount > 0;
    setBusy(busy);
    overviewNote.textContent = availableReview || availableNew ? '' : data.nextDueAt ? `Na teraz wszystko gotowe. Następna powtórka: ${new Date(data.nextDueAt).toLocaleString('pl-PL')}.` : 'Na teraz wszystko gotowe.';
  } catch (cause: any) {
    if (requestNumber !== overviewRequest) return;
    for (const id of ['cloze-overview-due', 'cloze-overview-reinforcement', 'cloze-overview-new', 'cloze-session-due', 'cloze-session-reinforcement', 'cloze-session-new']) document.getElementById(id)!.textContent = 'Błąd';
    availableReview = false; availableNew = false; setBusy(busy);
    overviewNote.textContent = 'Nie udało się pobrać liczników.';
    setError(`Nie udało się pobrać liczników: ${cause.message}`);
  }
}
async function request(url: string, options?: RequestInit) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) {
    const failure: any = new Error(typeof data.message === 'string' ? data.message : `Błąd ${response.status}`);
    failure.status = response.status;
    throw failure;
  }
  return data;
}
function showFailures(items: Record<string, string>, labels: Record<string, string> = {}) {
  failures.replaceChildren();
  const entries = Object.entries(items);
  failures.hidden = !entries.length;
  if (!entries.length) return;
  const grouped = new Map<string, Set<string>>();
  for (const [key, reason] of entries) {
    const senseId = key.split(':')[0];
    if (!grouped.has(senseId)) grouped.set(senseId, new Set());
    grouped.get(senseId)!.add(reason);
  }
  const heading = document.createElement('strong'); heading.textContent = `Nie udało się przygotować ćwiczeń dla ${grouped.size} znaczeń:`;
  const list = document.createElement('ul');
  for (const [senseId, reasons] of grouped) {
    const item = document.createElement('li'); item.textContent = `${labels[senseId] || senseId}: ${[...reasons].join(' ')}`; list.append(item);
  }
  failures.append(heading, list);
}
function generationProgress(data: any) {
  return data.generation?.processed == null || data.generation?.total == null ? 'Brak zapisanego postępu' : `${data.generation.processed} z ${data.generation.total} znaczeń wymagających ćwiczeń`;
}
function displayExercise(exercise: any) {
  const prompt: any[] = [], groups: Array<{ id: string; gaps: string[]; separators: string[] }> = [];
  const parts = exercise.prompt;
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i].gap_id) { prompt.push(parts[i]); continue; }
    const gaps = [parts[i].gap_id], separators: string[] = [];
    while (i + 1 < parts.length) {
      const next = parts[i + 1];
      if (next.gap_id) { separators.push(' '); gaps.push(next.gap_id); i++; continue; }
      if (typeof next.text === 'string' && /^\s+$/.test(next.text) && parts[i + 2]?.gap_id) {
        separators.push(next.text); gaps.push(parts[i + 2].gap_id); i += 2; continue;
      }
      break;
    }
    const id = gaps.length === 1 ? gaps[0] : `joined:${JSON.stringify(gaps)}`;
    groups.push({ id, gaps, separators }); prompt.push({ gap_id: id });
  }
  const answer_keys = Object.fromEntries(Object.entries(exercise.answer_keys || {}).slice(0, 1).map(([id, value]: [string, any]) => [id, {
    fragments: Object.fromEntries(groups.map((group) => [group.id, group.gaps.map((gap, i) => `${i ? group.separators[i - 1] : ''}${value.fragments[gap]}`).join('')]))
  }]));
  return { ...exercise, prompt, answer_keys, groups };
}
function originalResponses(exercise: any, display: any, values: Record<string, string>) {
  const matching = Object.entries(display.answer_keys).find(([, key]: [string, any]) => display.groups.every((group: any) => (values[group.id] || '').trim() === key.fragments[group.id]));
  if (matching) return { ...exercise.answer_keys[matching[0]].fragments };
  const result: Record<string, string> = {};
  for (const group of display.groups) {
    const value = values[group.id] || '';
    if (group.gaps.length === 1) { result[group.gaps[0]] = value; continue; }
    const words = value.trim().split(/\s+/);
    group.gaps.forEach((gap: string, index: number) => { result[gap] = index === group.gaps.length - 1 ? words.slice(index).join(' ') : words[index] || ''; });
  }
  return result;
}
function saveDraft() {
  const value = JSON.stringify(draft);
  localStorage.setItem(draftKey, value);
  if (draft?.sessionId) localStorage.setItem(`${draftKey}.${draft.sessionId}`, value);
}
function gapIds(exercise: any): string[] { return exercise.prompt.filter((p: any) => p.gap_id).map((p: any) => p.gap_id); }
function keys(exercise: any): any[] { return Object.values(exercise.answer_keys || {}); }
function redAt(exercise: any, values: Record<string, string>): number {
  const ids = gapIds(exercise); let candidates = keys(exercise); let index = 0;
  for (const id of ids) {
    let prefix = '';
    for (const char of Array.from(values[id] || '')) {
      prefix += char;
      candidates = candidates.filter((key: any) => (key.fragments[id] || '').startsWith(prefix));
      if (!candidates.length) return index;
      index++;
    }
    if (ids.slice(ids.indexOf(id) + 1).some((next) => !!values[next])) candidates = candidates.filter((key: any) => key.fragments[id] === (values[id] || ''));
  }
  return -1;
}
function resultFor(exercise: any, values: Record<string, string>, mistakes: number) {
  const ids = gapIds(exercise), chosen = keys(exercise)[0];
  const correct = !!chosen && ids.every((id) => (values[id] || '').trim() === chosen.fragments[id]);
  const sentence = exercise.prompt.map((p: any) => p.text ?? chosen?.fragments[p.gap_id] ?? '').join('');
  return { correct, sentence, rating: correct ? (mistakes === 0 ? 4 : mistakes === 1 ? 3 : 2) : 1 };
}
function paint(exercise: any) {
  if (!draft) return;
  const bad = redAt(exercise, draft.responses); let index = 0;
  for (const input of prompt.querySelectorAll<HTMLInputElement>('input[data-gap]')) {
    const output = input.nextElementSibling as HTMLElement; output.replaceChildren();
    for (const char of Array.from(input.value)) { const span = document.createElement('span'); span.textContent = char; span.className = bad >= 0 && index >= bad ? 'cloze-wrong' : 'cloze-correct'; output.append(span); index++; }
    input.setAttribute('aria-description', bad >= 0 ? 'Odpowiedź zawiera błędny fragment.' : 'Wpisany fragment pasuje do odpowiedzi.');
  }
}
function renderExercise(exercise: any) {
  polish.textContent = exercise.sentence_pl;
  prompt.replaceChildren();
  for (const part of exercise.prompt) {
    if (typeof part.text === 'string') { const span = document.createElement('span'); span.textContent = part.text; prompt.append(span); }
    else {
      const input = document.createElement('input'); input.className = 'cloze-gap'; input.type = 'text';
      input.autocomplete = 'off'; input.spellcheck = false; input.dataset.gap = part.gap_id;
      input.setAttribute('aria-label', `Luka ${part.gap_id}`); const wrap = document.createElement('span'); wrap.className = 'cloze-gap-wrap'; const typed = document.createElement('span'); typed.className = 'cloze-typed'; typed.setAttribute('aria-hidden', 'true'); wrap.append(input, typed); prompt.append(wrap);
      input.value = draft?.responses?.[part.gap_id] || '';
      input.disabled = busy || !!pending || draft?.stage === 'rating';
      input.style.width = `${Math.max(9, Array.from(input.value).length + 2)}ch`;
      input.addEventListener('focus', () => input.setSelectionRange(input.value.length, input.value.length));
      input.addEventListener('click', () => input.setSelectionRange(input.value.length, input.value.length));
      input.addEventListener('beforeinput', (event: InputEvent) => {
        const ids = gapIds(exercise), id = input.dataset.gap!, later = ids.slice(ids.indexOf(id) + 1).some((key) => !!draft.responses[key]);
        if (later || input.selectionStart !== input.value.length || input.selectionEnd !== input.value.length || (event.inputType.startsWith('delete') && event.inputType !== 'deleteContentBackward')) event.preventDefault();
      });
      input.addEventListener('input', () => {
        if (!draft || draft.stage !== 'typing') return;
        const id = input.dataset.gap!, before = draft.responses[id] || '', after = input.value;
        if (!after.startsWith(before) && !before.startsWith(after)) { input.value = before; return; }
        if (after.length > before.length) {
          let partial = before;
          for (const char of Array.from(after.slice(before.length))) {
            const oldBad = redAt(exercise, { ...draft.responses, [id]: partial }); partial += char;
            const values = { ...draft.responses, [id]: partial }, bad = redAt(exercise, values);
            const total = gapIds(exercise).reduce((n, gap) => n + Array.from(values[gap] || '').length, 0);
            if (oldBad < 0) draft.redCounted = false;
            if (bad >= 0 && !draft.redCounted && total > 1) { draft.mistakes++; draft.redCounted = true; }
          }
        }
        draft.responses[id] = after; input.style.width = `${Math.max(9, Array.from(after).length + 2)}ch`; if (redAt(exercise, draft.responses) < 0) draft.redCounted = false; saveDraft(); paint(exercise);
      });
    }
  }
  card.hidden = false;
  paint(exercise);
}
function render(data: any) {
  if (timer) { clearTimeout(timer); timer = undefined; }
  if (document.title === 'Filippo · Opcje nauki') {
    document.title = 'Filippo · Nauka cloze';
    const emphasis = document.createElement('em'); emphasis.textContent = 'cloze';
    document.getElementById('cloze-page-title')!.replaceChildren(document.createTextNode('Nauka '), emphasis);
    document.getElementById('cloze-page-description')!.textContent = 'Uzupełnij luki na podstawie polskiego zdania. Znaczenia do nauki wybiera kolejka FSRS.';
  }
  startPanel.hidden = true; sessionPanel.hidden = false;
  generationPending = data.status === 'queued' || data.status === 'running';
  generationRetry.hidden = generationPending || !['ready', 'failed'].includes(data.status) || !data.missingCount || data.completedCount > 0;
  setBusy(busy);
  progress.textContent = '';
  completion.hidden = true; returnHome.hidden = true;
  showFailures(data.failures || {}, data.failureLabels || {});
  card.hidden = true;
  feedbackPanel.hidden = true; submit.hidden = false;
  current = data.current;
  if (data.status === 'ready') void loadOverview();
  if (data.status === 'queued' || data.status === 'running') {
    progress.textContent = 'Przygotowywanie ćwiczeń…';
    generation.textContent = generationProgress(data);
    timer = window.setTimeout(load, 2500);
    return;
  }
  if (data.status === 'failed') {
    progress.textContent = 'Przygotowywanie przerwane';
    generation.textContent = Object.keys(data.failures || {}).length ? '' : 'Nie udało się przygotować ćwiczeń.';
    returnHome.hidden = false;
    return;
  }
  generation.textContent = data.missingCount && data.completedCount ? 'Brakujące znaczenia wrócą w kolejnej sesji.' : '';
  if (data.finished || !current) {
    progress.textContent = data.missingCount ? 'Nie udało się przygotować wszystkich ćwiczeń' : 'Sesja zakończona';
    setStatus(data.missingCount ? 'Część ćwiczeń nie powstała.' : 'Sesja zakończona.');
    completion.textContent = `Przećwiczone znaczenia: ${data.completedCount} z ${data.requestedCount}.` + (data.missingCount ? ` Brak ćwiczeń dla ${data.missingCount} znaczeń.` : '');
    completion.hidden = false; returnHome.hidden = false;
    return;
  }
  progress.textContent = current.kind === 'reinforcement' ? 'Utrwalenie' : `Ćwiczenie ${Math.min(data.completedCount + 1, data.requestedCount)} z ${data.requestedCount}`;
  if (draft?.sessionId !== sessionId) {
    try { draft = JSON.parse(localStorage.getItem(`${draftKey}.${sessionId}`) || 'null'); } catch { draft = null; }
  }
  if (!draft || draft.sessionId !== sessionId || draft.position !== current.position) { draft = { sessionId, position: current.position, responses: {}, mistakes: 0, stage: 'typing' }; saveDraft(); }
  const display = displayExercise(current.exercise);
  for (const group of display.groups) {
    if (group.gaps.length > 1 && draft.responses[group.id] === undefined && group.gaps.some((id: string) => draft.responses[id] !== undefined)) {
      draft.responses[group.id] = group.gaps.map((id: string, i: number) => `${i ? group.separators[i - 1] : ''}${draft.responses[id] || ''}`).join('');
      for (const id of group.gaps) delete draft.responses[id];
    }
  }
  saveDraft(); renderExercise(display);
  if (draft.stage === 'rating') showRating();
  prompt.querySelector('input')?.focus();
  setStatus('Wpisz osobno każde brakujące słowo.');
  setBusy(false);
}
function showRating() {
  if (!current || !draft) return;
  const result = resultFor(displayExercise(current.exercise), draft.responses, draft.mistakes);
  const reinforcement = current.kind === 'reinforcement';
  draft.proposed = reinforcement ? (result.correct ? 3 : 1) : result.rating; saveDraft();
  for (const input of prompt.querySelectorAll<HTMLInputElement>('input')) input.disabled = true;
  solution.textContent = result.sentence;
  const labels = ['','Again','Hard','Good','Easy'];
  rating.textContent = `Proponowana ocena: ${reinforcement && draft.proposed === 3 ? 'OK' : labels[draft.proposed]} — ${result.correct ? 'poprawnie' : 'błędnie'}`;
  for (const button of ratings.querySelectorAll<HTMLButtonElement>('button')) {
    const value = Number(button.dataset.rating);
    button.hidden = reinforcement && (value === 2 || value === 4);
    if (value === 3) button.textContent = reinforcement ? 'OK' : 'Good';
    button.setAttribute('aria-pressed', String(value === draft.proposed));
  }
  feedbackPanel.hidden = false; submit.hidden = true;
  setStatus('Wybierz ocenę lub naciśnij Enter, aby potwierdzić propozycję.');
}
function chooseRating(value: number) {
  if (!current || !draft || busy || pending || draft.stage !== 'rating') return;
  pending = { sessionId, eventId: crypto.randomUUID(), position: current.position, responses: originalResponses(current.exercise, displayExercise(current.exercise), draft.responses), rating: value, mistakeCount: draft.mistakes };
  localStorage.setItem(pendingKey, JSON.stringify(pending)); void sendPending();
}
async function load(preserveError = false) {
  if (!sessionId || busy) return;
  try { const data = await request(`/api/cloze/sessions/${encodeURIComponent(sessionId)}`); if (!preserveError) setError(''); render(data); return data; }
  catch (cause: any) {
    if (cause.status === 404) {
      sessionId = null; feedback = null;
      localStorage.removeItem(sessionKey); localStorage.removeItem(feedbackKey);
      if (timer) clearTimeout(timer);
      sessionPanel.hidden = true; startPanel.hidden = false;
      setBusy(false);
      setError(pending ? 'Zachowano oczekującą odpowiedź, ale jej sesja nie jest dostępna.' : ''); setStatus('Poprzednia sesja nie jest już dostępna. Rozpocznij nową.');
    } else setError(cause.message);
  }
}
async function sendPending() {
  if (!pending || busy || !sessionId) return;
  if (!pending.sessionId || pending.sessionId !== sessionId) { setError('Zachowano oczekującą odpowiedź bez zgodnego identyfikatora sesji. Nie można wysłać jej automatycznie.'); setBusy(false); return; }
  try {
    setBusy(true);
    setStatus('Zapisywanie odpowiedzi…');
    const data = await request(`/api/cloze/sessions/${encodeURIComponent(sessionId)}/answers`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(pending) });
    pending = null; localStorage.removeItem(pendingKey); setError('');
    draft = null; localStorage.removeItem(draftKey); localStorage.removeItem(`${draftKey}.${sessionId}`); feedback = null; localStorage.removeItem(feedbackKey);
    render(data);
  } catch (cause: any) {
    if (cause.status === 409 || cause.status === 400 || cause.status === 404) {
      pending = null; localStorage.removeItem(pendingKey);
      setError(cause.message);
      setBusy(false);
      await load(true);
    } else setError(`${cause.message} Odpowiedź pozostaje do ponowienia.`);
  }
  finally { setBusy(false); }
}
async function startSession(body: { count?: number; mode: 'new' | 'review' }) {
  if (busy || pending || generationPending) return;
  try {
    setBusy(true); setError(''); setStatus('Tworzenie sesji…');
    const data = await request('/api/cloze/sessions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    sessionId = data.id; localStorage.setItem(sessionKey, sessionId!); render(data);
  } catch (cause: any) { setError(cause.message); }
  finally { setBusy(false); }
}
startForm.addEventListener('submit', (event) => {
  event.preventDefault(); void startSession({ count: Number(count.value), mode: 'new' });
});
reviewStart.addEventListener('click', () => { void startSession({ mode: 'review' }); });
answerForm.addEventListener('submit', (event) => {
  event.preventDefault(); if (!current || busy || pending || !draft) return;
  const responses: Record<string, string> = {};
  for (const input of prompt.querySelectorAll<HTMLInputElement>('input[data-gap]')) responses[input.dataset.gap!] = input.value;
  draft.responses = responses; draft.stage = 'rating'; saveDraft(); showRating();
});
ratings.addEventListener('click', (event) => { const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-rating]'); if (button) chooseRating(Number(button.dataset.rating)); });
document.addEventListener('keydown', (event) => { if (event.key === 'Enter' && draft?.stage === 'rating' && !pending && !busy) { event.preventDefault(); const focused = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('#cloze-ratings button[data-rating]') : null; chooseRating(focused ? Number(focused.dataset.rating) : draft.proposed); } });
retry.addEventListener('click', () => { void sendPending(); });
discardPending.addEventListener('click', () => {
  if (!pending || busy || !window.confirm('Odrzucić niezapisaną odpowiedź? Tej operacji nie można cofnąć.')) return;
  pending = null; localStorage.removeItem(pendingKey); setError(''); setBusy(false);
  if (resumeRequested && sessionId !== resumeRequested) { sessionId = resumeRequested; localStorage.setItem(sessionKey, sessionId); void load(); }
});
generationRetry.addEventListener('click', async () => {
  if (!sessionId || busy || generationPending) return;
  try {
    setBusy(true); setError('');
    const data = await request(`/api/cloze/sessions/${encodeURIComponent(sessionId)}/retry-generation`, { method: 'POST' });
    render(data);
  } catch (cause: any) { setError(cause.message); }
  finally { setBusy(false); }
});
newButton.addEventListener('click', () => {
  if (busy || pending || generationPending) return;
  sessionId = null; feedback = null; draft = null; localStorage.removeItem(sessionKey); localStorage.removeItem(feedbackKey); localStorage.removeItem(draftKey);
  if (timer) clearTimeout(timer);
  sessionPanel.hidden = true; startPanel.hidden = false; setError(''); setStatus('');
});
const startReviewRequested = new URLSearchParams(window.location.search).get('start') === 'review';
const resumeRequested = new URLSearchParams(window.location.search).get('resume');
const optionsRequested = new URLSearchParams(window.location.search).get('view') === 'options';
if (startReviewRequested || resumeRequested) window.history.replaceState(null, '', window.location.pathname);
if (resumeRequested && sessionId !== resumeRequested && (!pending || pending.sessionId === resumeRequested)) {
  sessionId = resumeRequested; localStorage.setItem(sessionKey, sessionId);
}
if (pending && (!pending.sessionId || (resumeRequested && pending.sessionId !== resumeRequested) || (sessionId && pending.sessionId !== sessionId))) setError('Zachowano oczekującą odpowiedź bez zgodnego identyfikatora sesji. Nie można wysłać jej automatycznie.');
if (pending) setBusy(false);
if (optionsRequested) {
  // Keep the session and its draft intact while the learner considers other actions.
  document.title = 'Filippo · Opcje nauki';
  document.getElementById('cloze-page-title')!.textContent = 'Opcje nauki';
  document.getElementById('cloze-page-description')!.textContent = 'Wybierz powtórki albo określ liczbę nowych znaczeń.';
  document.getElementById('cloze-start-heading')!.textContent = 'Wybierz naukę';
  draft = null;
  if (pending) setError('Masz oczekującą odpowiedź. Wróć do bieżącej sesji, aby ponowić jej zapis przed rozpoczęciem nowej.');
  setBusy(true);
  void request('/api/today').then((today) => {
    if (!today || typeof today !== 'object' || !('activeSession' in today)) throw new Error('Niepoprawny stan sesji.');
    const active = today.activeSession;
    generationPending = active?.status === 'queued' || active?.status === 'running';
    if (generationPending) setStatus('Przygotowywanie ćwiczeń trwa. Wróć do bieżącej sesji, aby sprawdzić postęp.');
  }).catch(() => {
    generationPending = true;
    setError('Nie udało się sprawdzić stanu przygotowania sesji. Odśwież stronę lub wróć do bieżącej sesji.');
  }).finally(() => setBusy(false));
}
if (sessionId && !optionsRequested) { startPanel.hidden = true; sessionPanel.hidden = false; void load().then(async (data) => {
  if (pending) void sendPending();
  else if (startReviewRequested && data?.status === 'ready' && data.finished && !data.missingCount) {
    await loadOverview();
    if (availableReview && !pending) { sessionId = null; localStorage.removeItem(sessionKey); void startSession({ mode: 'review' }); }
  } else if (resumeRequested) setStatus('Wznowiono zapisaną sesję. Niezapisany tekst może nie być dostępny.');
}); }
void loadOverview().then(() => {
  if (!optionsRequested && startReviewRequested && !sessionId && !pending && availableReview) void startSession({ mode: 'review' });
});
})();
