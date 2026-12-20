(() => {
const startPanel = document.getElementById('cloze-start')!;
const exercisePanel = document.getElementById('cloze-exercise-panel')!;
const startForm = document.getElementById('cloze-start-form') as HTMLFormElement;
const startSubmit = document.getElementById('cloze-start-submit') as HTMLButtonElement;
const reviewStart = document.getElementById('cloze-review-start') as HTMLButtonElement;
const overviewNote = document.getElementById('cloze-overview-note')!;
const answerForm = document.getElementById('cloze-answer-form') as HTMLFormElement;
const submit = document.getElementById('cloze-submit') as HTMLButtonElement;
const card = document.getElementById('cloze-card')!;
const polish = document.getElementById('cloze-polish')!;
const prompt = document.getElementById('cloze-prompt')!;
const accents = document.getElementById('cloze-accents')!;
const accentsPanel = document.getElementById('cloze-accents-panel') as HTMLDetailsElement;
const progress = document.getElementById('cloze-progress')!;
const generation = document.getElementById('cloze-generation')!;
const failures = document.getElementById('cloze-failures')!;
const status = document.getElementById('cloze-status')!;
const error = document.getElementById('cloze-error')!;
const newButton = document.getElementById('cloze-new') as HTMLButtonElement;
const generationRetry = document.getElementById('cloze-generation-retry') as HTMLButtonElement;
const retry = document.getElementById('cloze-retry') as HTMLButtonElement;
const completion = document.getElementById('cloze-completion')!;
const confirmNew = document.getElementById('cloze-confirm-new')!;
const confirmNewYes = document.getElementById('cloze-confirm-new-yes') as HTMLButtonElement;
const confirmNewNo = document.getElementById('cloze-confirm-new-no') as HTMLButtonElement;
const confirmReview = document.getElementById('cloze-confirm-review')!;
const confirmReviewYes = document.getElementById('cloze-confirm-review-yes') as HTMLButtonElement;
const confirmReviewNo = document.getElementById('cloze-confirm-review-no') as HTMLButtonElement;
const returnHome = document.getElementById('cloze-return')!;
const discardPending = document.getElementById('cloze-discard-pending') as HTMLButtonElement;
const feedbackPanel = document.getElementById('cloze-feedback')!;
const solution = document.getElementById('cloze-solution')!;
const copyWord = document.getElementById('cloze-copy-word') as HTMLButtonElement;
const copySentence = document.getElementById('cloze-copy-sentence') as HTMLButtonElement;
const copyStatus = document.getElementById('cloze-copy-status')!;
const ratings = document.getElementById('cloze-ratings')!;
const mobileRatings = document.getElementById('cloze-mobile-ratings')!;
const assignmentKey = 'filippo.cloze.assignment';
const reviewFlowKey = 'filippo.cloze.review-flow';
const modeKey = 'filippo.cloze.mode';
const declinedReviewKey = 'filippo.cloze.declined-review';
let reviewFlow = (localStorage.getItem(modeKey) || (localStorage.getItem(reviewFlowKey) === 'true' ? 'review' : 'new')) === 'review';
let declinedReview = localStorage.getItem(declinedReviewKey) === 'true';
function setReviewFlow(value: boolean) { reviewFlow = value; localStorage.setItem(modeKey, value ? 'review' : 'new'); localStorage.removeItem(reviewFlowKey); }
function setDeclinedReview(value: boolean) { declinedReview = value; if (value) localStorage.setItem(declinedReviewKey, 'true'); else localStorage.removeItem(declinedReviewKey); }
const pendingKey = 'filippo.cloze.pending';
const draftKey = 'filippo.cloze.draft';
let draft: any = null;
try { draft = JSON.parse(localStorage.getItem(draftKey) || 'null'); } catch { localStorage.removeItem(draftKey); }
if (typeof draft?.assignmentId === 'string' && !localStorage.getItem(`${draftKey}.${draft.assignmentId}`)) localStorage.setItem(`${draftKey}.${draft.assignmentId}`, JSON.stringify(draft));
let assignmentId = localStorage.getItem(assignmentKey);
let pending: any = null;
try { pending = JSON.parse(localStorage.getItem(pendingKey) || 'null'); } catch { localStorage.removeItem(pendingKey); }
let busy = false;
let pendingRejected = false;
let generationPending = false;
let shortcutPending = false;
let timer: number | undefined;
let overviewTimer: number | undefined;
let refreshingOverview = false;
let waitingForReview = false;
let current: any = null;
let lastGap: HTMLInputElement | null = null;
let overviewRequest = 0;
let availableReview = false;
let availableNew = false;
let nextDueAt: string | null = null;
let copyVersion = 0;

function updateCopyActions() {
  copyVersion++;
  copyStatus.textContent = '';
  const inputs = [...prompt.querySelectorAll<HTMLInputElement>('input[data-gap]')];
  copyWord.hidden = copySentence.hidden = !inputs.length || (draft?.stage !== 'rating' && inputs.some((input) => !input.value.trim()));
}
async function copyText(sentence: boolean) {
  if (!current || !draft || copyWord.hidden) return;
  const display = displayExercise(current.exercise);
  const values: Record<string, string> = draft.stage === 'rating'
    ? ((Object.values(display.answer_keys || {})[0] as any)?.fragments || {})
    : Object.fromEntries([...prompt.querySelectorAll<HTMLInputElement>('input[data-gap]')].map((input) => [input.dataset.gap!, input.value.trim()]));
  const text = sentence
    ? display.prompt.map((part: any) => part.text ?? values[part.gap_id] ?? '').join('')
    : display.groups.map((group: any) => values[group.id] || '').join(' ');
  const version = ++copyVersion;
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(text);
    if (version === copyVersion) copyStatus.textContent = sentence ? 'Skopiowano włoskie zdanie.' : 'Skopiowano słowo lub wyrażenie.';
  } catch {
    if (version === copyVersion) copyStatus.textContent = 'Nie udało się skopiować. Sprawdź dostęp przeglądarki do schowka.';
  }
}
copyWord.addEventListener('click', () => { void copyText(false); });
copySentence.addEventListener('click', () => { void copyText(true); });

function setError(message: string) { error.textContent = message; error.hidden = !message; }
function setStatus(message: string) { status.textContent = message; }
function setBusy(value: boolean) { busy = value; submit.disabled = value || !!pending; for (const input of prompt.querySelectorAll<HTMLInputElement>('input')) input.disabled = value || !!pending || draft?.stage === 'rating'; for (const button of accents.querySelectorAll<HTMLButtonElement>('button')) button.disabled = value || !!pending || draft?.stage === 'rating'; retry.hidden = !pending || !pending.assignmentId || pending.assignmentId !== assignmentId; retry.disabled = value; discardPending.hidden = !pending || (!pendingRejected && !!pending.assignmentId && pending.assignmentId === assignmentId); discardPending.disabled = value; newButton.disabled = value || !!pending || generationPending || shortcutPending; newButton.textContent = generationPending ? 'Poczekaj' : 'Wróć do wyboru'; generationRetry.disabled = value; reviewStart.disabled = value || !!pending || generationPending || shortcutPending || !availableReview; startSubmit.disabled = value || !!pending || generationPending || shortcutPending || !availableNew; }
async function loadOverview() {
  const requestNumber = ++overviewRequest;
  try {
    const data = await request('/api/study/overview');
    if (requestNumber !== overviewRequest) return false;
    document.getElementById('cloze-overview-due')!.textContent = String(data.dueCount);
    document.getElementById('cloze-overview-new')!.textContent = String(data.newCount);
    document.getElementById('cloze-current-due')!.textContent = String(data.dueCount);
    document.getElementById('cloze-current-new')!.textContent = String(data.newCount);
    availableReview = data.dueCount > 0;
    if (!availableReview && declinedReview) setDeclinedReview(false);
    availableNew = data.newCount > 0;
    nextDueAt = data.nextDueAt || null;
    if (overviewTimer !== undefined) window.clearTimeout(overviewTimer);
    overviewTimer = undefined;
    const dueTime = nextDueAt ? new Date(nextDueAt).getTime() : NaN;
    if (Number.isFinite(dueTime) && dueTime > Date.now()) {
      const delay = Math.min(2147483647, Math.max(1000, dueTime - Date.now()));
      overviewTimer = window.setTimeout(() => { overviewTimer = undefined; void refreshOverview(); }, delay);
    }
    setBusy(busy);
    overviewNote.textContent = data.blockedCount ? `Część znaczeń (${data.blockedCount}) oczekuje na dostępne ćwiczenia.` : data.nextDueAt ? `${availableReview || availableNew ? '' : 'Na teraz wszystko gotowe. '}Następna powtórka: ${new Date(data.nextDueAt).toLocaleString('pl-PL')}.` : availableReview || availableNew ? '' : 'Na teraz wszystko gotowe.';
    return true;
  } catch (cause: any) {
    if (requestNumber !== overviewRequest) return false;
    for (const id of ['cloze-overview-due', 'cloze-overview-new', 'cloze-current-due', 'cloze-current-new']) document.getElementById(id)!.textContent = 'Błąd';
    availableReview = false; availableNew = false; setBusy(busy);
    overviewNote.textContent = 'Nie udało się pobrać liczników.';
    setError(`Nie udało się pobrać liczników: ${cause.message}`);
    return false;
  }
}
async function refreshOverview() {
  if (refreshingOverview) return;
  refreshingOverview = true;
  try {
    const updated = await loadOverview();
    if (updated && waitingForReview && availableReview && !busy && !pending && !generationPending && !shortcutPending && confirmNew.hidden) {
      waitingForReview = false;
      await continueLearning();
    }
  } finally { refreshingOverview = false; }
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
  const fragments: any = (Object.values(exercise.answer_keys || {})[0] as any)?.fragments || {};
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i].gap_id) { prompt.push(parts[i]); continue; }
    const gaps = [parts[i].gap_id], separators: string[] = [];
    while (i + 1 < parts.length) {
      const next = parts[i + 1];
      if (next.gap_id) { separators.push(normalizeApostrophes(fragments[gaps[gaps.length - 1]] || '').endsWith("'") ? '' : ' '); gaps.push(next.gap_id); i++; continue; }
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
  const matching = Object.entries(display.answer_keys).find(([, key]: [string, any]) => display.groups.every((group: any) => normalizeApostrophes((values[group.id] || '').trim()) === normalizeApostrophes(key.fragments[group.id] || '')));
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
  if (draft?.assignmentId) localStorage.setItem(`${draftKey}.${draft.assignmentId}`, value);
}
function paint(exercise: any) {
  if (!draft) return;
  const bad = redAt(exercise, draft.responses); let index = 0;
  const expected: any = Object.values(exercise.answer_keys || {})[0];
  for (const input of prompt.querySelectorAll<HTMLInputElement>('input[data-gap]')) {
    const output = input.nextElementSibling as HTMLElement; output.replaceChildren();
    for (const char of Array.from(input.value)) { const span = document.createElement('span'); span.textContent = char; span.className = draft.incompleteWarning || (bad >= 0 && index >= bad) ? 'cloze-wrong' : 'cloze-correct'; output.append(span); index++; }
    const example: string = draft.stage === 'correction' ? expected?.fragments?.[input.dataset.gap!] || '' : '';
    if (example) { const hint = document.createElement('span'); hint.className = 'cloze-expected'; hint.textContent = example.slice(input.value.length); output.append(hint); }
    input.setAttribute('aria-description', example ? `Przepisz: ${example}. ${bad >= 0 ? 'Wpis zawiera błędny fragment.' : ''}` : draft.incompleteWarning ? 'Odpowiedź jest niepełna. Uzupełnij ją lub zatwierdź ponownie.' : bad >= 0 ? 'Odpowiedź zawiera błędny fragment.' : 'Wpisany fragment pasuje do odpowiedzi.');
  }
}
function resizeAnswer(input: HTMLInputElement) {
  const style = window.getComputedStyle(input);
  if (input.parentElement?.classList.contains('cloze-gap-wrap-correction')) {
    const overlay = input.nextElementSibling as HTMLElement;
    const pixels = (value: string) => Number.parseFloat(value) || 0;
    overlay.style.paddingLeft = `${pixels(style.paddingLeft) + pixels(style.borderLeftWidth)}px`;
    overlay.style.paddingRight = `${pixels(style.paddingRight) + pixels(style.borderRightWidth)}px`;
  }
  const edges = [style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth]
    .reduce((sum, value) => sum + (Number.parseFloat(value) || 0), 0);
  input.style.width = `calc(${Math.max(Array.from(input.value).length, Number(input.dataset.exampleLength) || 0)}ch + ${edges}px)`;
}
function renderExercise(exercise: any) {
  polish.textContent = exercise.sentence_pl;
  lastGap = null; accentsPanel.open = false; accentsPanel.hidden = draft?.stage === 'rating';
  prompt.replaceChildren();
  const lastGapId = exercise.groups.at(-1)?.id;
  for (const part of exercise.prompt) {
    if (typeof part.text === 'string') { const span = document.createElement('span'); span.textContent = part.text; prompt.append(span); }
    else {
      const input = document.createElement('input'); input.className = 'cloze-gap'; input.type = 'text';
      input.autocomplete = 'off'; input.setAttribute('autocapitalize', 'none'); input.setAttribute('autocorrect', 'off'); input.spellcheck = false; input.dataset.gap = part.gap_id;
      input.setAttribute('aria-label', `Luka ${part.gap_id}`); const wrap = document.createElement('span'); wrap.className = 'cloze-gap-wrap'; if (draft?.stage === 'correction') wrap.classList.add('cloze-gap-wrap-correction'); const typed = document.createElement('span'); typed.className = 'cloze-typed'; typed.setAttribute('aria-hidden', 'true'); wrap.append(input, typed); prompt.append(wrap);
      if (part.gap_id === lastGapId) prompt.append(copyWord);
      input.value = draft?.responses?.[part.gap_id] || '';
      if (draft?.stage === 'correction') { const key: any = Object.values(exercise.answer_keys || {})[0]; input.dataset.exampleLength = String(Array.from(key?.fragments?.[part.gap_id] || '').length); }
      input.disabled = busy || !!pending || draft?.stage === 'rating';
      resizeAnswer(input);
      let composing = false;
      let lastAppend: { before: string; mistakes: number; redCounted: boolean } | null = null;
      input.addEventListener('focus', () => { lastGap = input; input.setSelectionRange(input.value.length, input.value.length); });
      input.addEventListener('click', () => input.setSelectionRange(input.value.length, input.value.length));
      input.addEventListener('beforeinput', (event: InputEvent) => {
        const ids = gapIds(exercise), id = input.dataset.gap!, later = ids.slice(ids.indexOf(id) + 1).some((key) => !!draft.responses[key]);
        const selected = input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0);
        const accentBase = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '');
        const selectedAccent = event.inputType === 'insertText' && input.selectionEnd === input.value.length && Array.from(selected).length === 1 && !!event.data && Array.from(event.data).length === 1 && accentBase(selected) === accentBase(event.data);
        const replacingAccent = selectedAccent || event.isComposing || event.inputType === 'insertReplacementText' || event.inputType === 'insertCompositionText' || event.inputType === 'deleteCompositionText';
        if (later || (!replacingAccent && (input.selectionStart !== input.value.length || input.selectionEnd !== input.value.length || (event.inputType.startsWith('delete') && event.inputType !== 'deleteContentBackward')))) event.preventDefault();
      });
      const commitInput = () => {
        if (!draft || (draft.stage !== 'typing' && draft.stage !== 'correction')) return;
        const id = input.dataset.gap!, before: string = draft.responses[id] || '', after = input.value.normalize('NFC');
        const beforeChars = Array.from(before), afterChars = Array.from(after);
        const base = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '');
        const accentReplacement = beforeChars.length === afterChars.length && beforeChars.length > 0
          && beforeChars.slice(0, -1).join('') === afterChars.slice(0, -1).join('')
          && beforeChars.at(-1) !== afterChars.at(-1) && base(beforeChars.at(-1)!) === base(afterChars.at(-1)!);
        if (!after.startsWith(before) && !before.startsWith(after) && !accentReplacement) { input.value = before; return; }
        input.value = after;
        if (draft.stage === 'typing' && accentReplacement && lastAppend?.before === beforeChars.slice(0, -1).join('') && redAt(exercise, { ...draft.responses, [id]: after }) < 0) {
          draft.mistakes = lastAppend.mistakes; draft.redCounted = lastAppend.redCounted;
        }
        if (draft.stage === 'typing' && accentReplacement && redAt(exercise, draft.responses) < 0 && redAt(exercise, { ...draft.responses, [id]: after }) >= 0 && !draft.redCounted) {
          draft.mistakes++; draft.redCounted = true;
        }
        if (after !== before && draft.incompleteWarning) { draft.incompleteWarning = false; setStatus('Wpisz osobno każde brakujące słowo.'); }
        if (after.length > before.length) {
          const added = Array.from(after.slice(before.length));
          lastAppend = added.length === 1 && /^\p{L}$/u.test(added[0]) ? { before, mistakes: draft.mistakes, redCounted: !!draft.redCounted } : null;
          let partial = before;
          for (const char of added) {
            const oldBad = redAt(exercise, { ...draft.responses, [id]: partial }); partial += char;
            const values = { ...draft.responses, [id]: partial }, bad = redAt(exercise, values);
            const total = gapIds(exercise).reduce((n, gap) => n + Array.from(values[gap] || '').length, 0);
            if (oldBad < 0) draft.redCounted = false;
            if (draft.stage === 'typing' && bad >= 0 && !draft.redCounted && total > 1) { draft.mistakes++; draft.redCounted = true; }
          }
        } else if (after !== before) lastAppend = null;
        draft.responses[id] = after; resizeAnswer(input); if (redAt(exercise, draft.responses) < 0) draft.redCounted = false; saveDraft(); paint(exercise); updateCopyActions();
      };
      input.addEventListener('compositionstart', () => { composing = true; });
      input.addEventListener('compositionend', () => { composing = false; commitInput(); });
      input.addEventListener('input', (event: InputEvent) => {
        if (composing || event.isComposing) { resizeAnswer(input); paint(exercise); return; }
        commitInput();
      });
    }
  }
  prompt.append(copySentence);
  card.hidden = false;
  paint(exercise);
  updateCopyActions();
}
function render(data: any) {
  copyVersion++; copyWord.hidden = copySentence.hidden = true; copyStatus.textContent = '';
  if (timer) { clearTimeout(timer); timer = undefined; }
  if (document.title === 'Filippo · Opcje nauki') {
    document.title = 'Filippo · Nauka cloze';
    const emphasis = document.createElement('em'); emphasis.textContent = 'cloze';
    document.getElementById('cloze-page-title')!.replaceChildren(document.createTextNode('Nauka '), emphasis);
    document.getElementById('cloze-page-description')!.textContent = 'Uzupełnij luki na podstawie polskiego zdania. Znaczenia do nauki wybiera kolejka FSRS.';
  }
  startPanel.hidden = true; exercisePanel.hidden = false;
  generationPending = data.status === 'queued' || data.status === 'running';
  generationRetry.hidden = data.status !== 'failed';
  setBusy(busy);
  progress.textContent = '';
  completion.hidden = true; returnHome.hidden = true; confirmNew.hidden = true; confirmReview.hidden = true;
  showFailures(data.failures || {}, data.failureLabels || {});
  card.hidden = true;
  feedbackPanel.hidden = true; mobileRatings.hidden = true; submit.hidden = false;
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
  generation.textContent = '';
  if (data.finished || !current) {
    waitingForReview = true;
    progress.textContent = 'Na teraz wszystko gotowe';
    setStatus('Na teraz wszystko gotowe.');
    completion.textContent = '';
    completion.hidden = false; returnHome.hidden = false;
    return;
  }
  progress.textContent = 'Ćwiczenie';
  if (draft?.assignmentId !== assignmentId) {
    try { draft = JSON.parse(localStorage.getItem(`${draftKey}.${assignmentId}`) || 'null'); } catch { draft = null; }
  }
  if (!draft || draft.assignmentId !== assignmentId) { draft = { assignmentId, responses: {}, mistakes: 0, stage: 'typing' }; saveDraft(); }
  const display = displayExercise(current.exercise);
  for (const group of display.groups) {
    if (group.gaps.length > 1 && draft.responses[group.id] === undefined && group.gaps.some((id: string) => draft.responses[id] !== undefined)) {
      draft.responses[group.id] = group.gaps.map((id: string, i: number) => `${i ? group.separators[i - 1] : ''}${draft.responses[id] || ''}`).join('');
      for (const id of group.gaps) delete draft.responses[id];
    }
  }
  saveDraft(); renderExercise(display);
  if (draft.stage === 'rating') showRating();
  else setStatus(draft.stage === 'correction' ? '' : draft.incompleteWarning ? 'Odpowiedź jest niepełna. Uzupełnij ją lub zatwierdź ponownie.' : 'Wpisz osobno każde brakujące słowo.');
  setBusy(false);
  if ((draft.stage === 'typing' || draft.stage === 'correction') && !pending) prompt.querySelector<HTMLInputElement>('input:not(:disabled)')?.focus();
}
function showRating() {
  if (!current || !draft) return;
  accentsPanel.hidden = true;
  const display = displayExercise(current.exercise);
  const result = resultFor(display, draft.responses, draft.mistakes);
  draft.proposed = result.rating; saveDraft();
  for (const input of prompt.querySelectorAll<HTMLInputElement>('input')) input.disabled = true;
  const answer: any = Object.values(display.answer_keys || {})[0];
  solution.replaceChildren();
  let meaningIndex = 0;
  for (const part of display.prompt) {
    if (typeof part.text === 'string') solution.append(document.createTextNode(part.text));
    else {
      const wrapper = document.createElement('span'); wrapper.className = 'cloze-meaning';
      const fragment = document.createElement('u');
      fragment.textContent = answer?.fragments?.[part.gap_id] || '';
      fragment.tabIndex = 0; fragment.dataset.meaning = '';
      fragment.addEventListener('keydown', (event) => { if (event.key === 'Escape') wrapper.classList.add('cloze-meaning-dismissed'); });
      fragment.addEventListener('focus', () => wrapper.classList.remove('cloze-meaning-dismissed'));
      wrapper.addEventListener('mouseenter', () => wrapper.classList.remove('cloze-meaning-dismissed'));
      const tooltip = document.createElement('span'); tooltip.className = 'cloze-meaning-tooltip';
      tooltip.id = `cloze-meaning-${meaningIndex++}`; tooltip.setAttribute('role', 'tooltip');
      tooltip.textContent = typeof current.meaningPl === 'string' && current.meaningPl.trim() ? current.meaningPl : 'Brak polskiego wyjaśnienia tego znaczenia.';
      fragment.setAttribute('aria-describedby', tooltip.id);
      wrapper.append(fragment, tooltip); solution.append(wrapper);
    }
  }
  for (const button of [...ratings.querySelectorAll<HTMLButtonElement>('button'), ...mobileRatings.querySelectorAll<HTMLButtonElement>('button')]) {
    const value = Number(button.dataset.rating);
    button.hidden = !!draft.originalIncorrect && value !== 1;
    if (value === 3) button.textContent = 'Good';
    button.setAttribute('aria-pressed', String(value === draft.proposed));
  }
  feedbackPanel.hidden = false; mobileRatings.hidden = false; submit.hidden = true;
  updateCopyActions();
  setStatus(draft.originalIncorrect ? 'Naciśnij Again lub Enter, aby przejść dalej.' : 'Wybierz ocenę lub naciśnij Enter, aby potwierdzić propozycję.');
}
function chooseRating(value: number) {
  if (!current || !draft || busy || pending || draft.stage !== 'rating' || (draft.originalIncorrect && value !== 1)) return;
  pending = { assignmentId, eventId: crypto.randomUUID(), responses: originalResponses(current.exercise, displayExercise(current.exercise), draft.responses), rating: value, mistakeCount: draft.mistakes, advance: reviewFlow, ...(reviewFlow ? { advanceMode: 'review' } : {}) };
  localStorage.setItem(pendingKey, JSON.stringify(pending)); void sendPending();
}
async function load(preserveError = false) {
  if (!assignmentId || busy) return;
  try { const data = await request(`/api/cloze/assignments/${encodeURIComponent(assignmentId)}`); if (!preserveError) setError(''); render(data); return data; }
  catch (cause: any) {
    if (cause.status === 404) {
      assignmentId = null;
      localStorage.removeItem(assignmentKey);
      if (timer) clearTimeout(timer);
      exercisePanel.hidden = true; startPanel.hidden = false;
      setBusy(false);
      setError(pending ? 'Zachowano oczekującą odpowiedź, ale jej ćwiczenie nie jest dostępne.' : ''); setStatus('Poprzednie ćwiczenie nie jest już dostępne. Rozpocznij naukę ponownie.');
    } else setError(cause.message);
  }
}
async function sendPending() {
  let advance = false;
  if (!pending || busy || !assignmentId) return;
  if (!pending.assignmentId || pending.assignmentId !== assignmentId) { setError('Zachowano oczekującą odpowiedź bez zgodnego identyfikatora ćwiczenia. Nie można wysłać jej automatycznie.'); setBusy(false); return; }
  try {
    setBusy(true);
    setStatus('Zapisywanie odpowiedzi…');
    const safePending = pending.advance && pending.advanceMode !== 'review' ? { ...pending, advance: false } : pending;
    const data = await request(`/api/cloze/assignments/${encodeURIComponent(assignmentId)}/answers`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(safePending) });
    pending = null; localStorage.removeItem(pendingKey); setError('');
    draft = null; localStorage.removeItem(draftKey); localStorage.removeItem(`${draftKey}.${assignmentId}`);
    if (data.next?.id && data.next.current) {
      assignmentId = data.next.id; localStorage.setItem(assignmentKey, assignmentId!); render(data.next);
    } else {
      render(data);
      advance = data.finished;
    }
  } catch (cause: any) {
    if (cause.status === 409 || cause.status === 400 || cause.status === 404) {
      pendingRejected = true;
      setError(`${cause.message} Odpowiedź pozostaje zachowana; możesz ją odrzucić.`);
      setBusy(false);
      await load(true);
    } else setError(`${cause.message} Odpowiedź pozostaje do ponowienia.`);
  }
  finally { setBusy(false); }
  if (advance) await continueLearning();
}
function askToSwitch(panel: HTMLElement, yesButton: HTMLButtonElement, noButton: HTMLButtonElement): Promise<boolean> {
  panel.hidden = false;
  setBusy(true);
  yesButton.focus();
  return new Promise((resolve) => {
    const finish = (accepted: boolean) => {
      yesButton.removeEventListener('click', yes);
      noButton.removeEventListener('click', no);
      panel.hidden = true;
      setBusy(false);
      resolve(accepted);
    };
    const yes = () => finish(true);
    const no = () => finish(false);
    yesButton.addEventListener('click', yes);
    noButton.addEventListener('click', no);
  });
}
async function continueLearning() {
  waitingForReview = false;
  if (!await loadOverview()) return;
  if (availableReview || availableNew) {
    if (!availableReview && availableNew && reviewFlow) {
      startPanel.hidden = true; exercisePanel.hidden = false;
      progress.textContent = 'Powtórki zakończone';
      const accepted = await askToSwitch(confirmNew, confirmNewYes, confirmNewNo);
      if (!accepted) {
        exercisePanel.hidden = true; startPanel.hidden = false;
        setStatus('Powtórki zakończone.');
        startSubmit.focus();
        return;
      }
      setReviewFlow(false); setDeclinedReview(false);
    } else if (!reviewFlow && availableReview && (!declinedReview || !availableNew)) {
      confirmReviewNo.textContent = availableNew ? 'Nie, kontynuuj nowe' : 'Nie, zakończ';
      const accepted = await askToSwitch(confirmReview, confirmReviewYes, confirmReviewNo);
      if (accepted) { setReviewFlow(true); setDeclinedReview(false); }
      else if (availableNew) setDeclinedReview(true);
      else { exercisePanel.hidden = true; startPanel.hidden = false; setStatus('Na teraz wszystko gotowe.'); return; }
    }
    await startAssignment({ mode: reviewFlow ? 'review' : 'new' });
  } else {
    progress.textContent = 'Na teraz wszystko gotowe'; completion.textContent = overviewNote.textContent;
    waitingForReview = true;
  }
}
async function startAssignment(body: { mode: 'new' | 'review' | 'all' }) {
  if (busy || pending || generationPending) return;
  waitingForReview = false;
  let unavailable = false;
  try {
    setBusy(true); setError(''); setStatus('Przygotowywanie ćwiczenia…');
    const data = await request('/api/cloze/assignments', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    assignmentId = data.id; localStorage.setItem(assignmentKey, assignmentId!); render(data);
  } catch (cause: any) { setError(cause.message); unavailable = cause.status === 400 && body.mode === 'review'; }
  finally { setBusy(false); }
  if (unavailable && await loadOverview() && !availableReview && availableNew) await continueLearning();
}
startForm.addEventListener('submit', (event) => {
  event.preventDefault(); setReviewFlow(false); setDeclinedReview(false); void startAssignment({ mode: 'new' });
});
reviewStart.addEventListener('click', () => { setReviewFlow(true); setDeclinedReview(false); void startAssignment({ mode: 'review' }); });
answerForm.addEventListener('submit', (event) => {
  event.preventDefault(); if (!current || busy || pending || !draft) return;
  const responses: Record<string, string> = {};
  for (const input of prompt.querySelectorAll<HTMLInputElement>('input[data-gap]')) responses[input.dataset.gap!] = input.value;
  const exercise = displayExercise(current.exercise);
  if (draft.stage === 'correction') {
    draft.responses = responses;
    if (!resultFor(exercise, responses, 0).correct) { saveDraft(); paint(exercise); setStatus('Przepisz cały szary tekst poprawnie, aby przejść do oceny.'); return; }
    draft.responses = draft.originalResponses; draft.stage = 'rating'; saveDraft(); showRating(); return;
  }
  if (draft.stage !== 'typing') return;
  const changed = gapIds(exercise).some((id) => (responses[id] || '') !== (draft.responses[id] || ''));
  if (changed) draft.incompleteWarning = false;
  draft.responses = responses;
  const hasText = Object.values(responses).some((value) => value.trim().length > 0);
  if (hasText && isIncomplete(exercise, responses) && !draft.incompleteWarning) {
    if (!draft.incompleteMistakeCounted) { draft.mistakes++; draft.incompleteMistakeCounted = true; }
    draft.incompleteWarning = true; saveDraft(); paint(exercise);
    setStatus('Odpowiedź jest niepełna. Uzupełnij ją lub zatwierdź ponownie.');
    return;
  }
  draft.incompleteWarning = false;
  if (!resultFor(exercise, responses, draft.mistakes).correct) {
    draft.originalResponses = { ...responses }; draft.originalIncorrect = true; draft.responses = {}; draft.stage = 'correction'; saveDraft();
    renderExercise(exercise); setBusy(false); setStatus('');
    prompt.querySelector<HTMLInputElement>('input:not(:disabled)')?.focus(); return;
  }
  draft.stage = 'rating'; saveDraft();
  const result = resultFor(exercise, responses, draft.mistakes);
  if (result.rating === 4) chooseRating(4);
  else showRating();
});
accents.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-accent]');
  if (!button || button.disabled || busy || pending || (draft?.stage !== 'typing' && draft?.stage !== 'correction')) return;
  const input = lastGap?.isConnected ? lastGap : prompt.querySelector<HTMLInputElement>('input:not(:disabled)');
  if (!input || input.disabled) return;
  const display = displayExercise(current.exercise), ids = gapIds(display), index = ids.indexOf(input.dataset.gap!);
  if (index < 0 || ids.slice(index + 1).some((id: string) => !!draft.responses[id])) { input.focus(); return; }
  input.value += button.dataset.accent || '';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.focus();
});
ratings.addEventListener('click', (event) => { const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-rating]'); if (button) chooseRating(Number(button.dataset.rating)); });
mobileRatings.addEventListener('click', (event) => { const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-rating]'); if (button) chooseRating(Number(button.dataset.rating)); });
document.addEventListener('keydown', (event) => { if (event.key === 'Enter' && draft?.stage === 'rating' && !pending && !busy) { if (event.target instanceof Element && event.target.closest('[data-meaning], .cloze-copy-icon')) return; event.preventDefault(); const focused = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('#cloze-ratings button[data-rating], #cloze-mobile-ratings button[data-rating]') : null; chooseRating(focused ? Number(focused.dataset.rating) : draft.proposed); } });
retry.addEventListener('click', () => { void sendPending(); });
discardPending.addEventListener('click', () => {
  if (!pending || busy || !window.confirm('Odrzucić niezapisaną odpowiedź? Tej operacji nie można cofnąć.')) return;
  pending = null; pendingRejected = false; localStorage.removeItem(pendingKey); setError(''); setBusy(false);
  if (resumeRequested && assignmentId !== resumeRequested) { assignmentId = resumeRequested; localStorage.setItem(assignmentKey, assignmentId); void load(); }
});
generationRetry.addEventListener('click', async () => {
  if (!assignmentId || busy || generationPending) return;
  try {
    setBusy(true); setError('');
    const data = await request(`/api/cloze/assignments/${encodeURIComponent(assignmentId)}/retry-generation`, { method: 'POST' });
    render(data);
  } catch (cause: any) { setError(cause.message); }
  finally { setBusy(false); }
});
newButton.addEventListener('click', () => {
  if (busy || pending || generationPending) return;
  waitingForReview = false;
  assignmentId = null; draft = null; localStorage.removeItem(assignmentKey); localStorage.removeItem(draftKey);
  if (timer) clearTimeout(timer);
  exercisePanel.hidden = true; startPanel.hidden = false; setError(''); setStatus('');
});
window.setInterval(() => { void refreshOverview(); }, 10 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void refreshOverview(); });
const startReviewRequested = new URLSearchParams(window.location.search).get('start') === 'review';
const startNewRequested = new URLSearchParams(window.location.search).get('start') === 'new';
const resumeRequested = new URLSearchParams(window.location.search).get('resume');
const optionsRequested = new URLSearchParams(window.location.search).get('view') === 'options';
if (startReviewRequested) setReviewFlow(true);
if (startReviewRequested || startNewRequested || resumeRequested) window.history.replaceState(null, '', window.location.pathname);
if (resumeRequested && assignmentId !== resumeRequested && (!pending || pending.assignmentId === resumeRequested)) {
  assignmentId = resumeRequested; localStorage.setItem(assignmentKey, assignmentId);
}
if (pending && (!pending.assignmentId || (resumeRequested && pending.assignmentId !== resumeRequested) || (assignmentId && pending.assignmentId !== assignmentId))) setError('Zachowano oczekującą odpowiedź bez zgodnego identyfikatora ćwiczenia. Nie można wysłać jej automatycznie.');
if (pending) setBusy(false);
if (optionsRequested) {
  // Keep the current assignment and draft while the learner considers other actions.
  document.title = 'Filippo · Opcje nauki';
  document.getElementById('cloze-page-title')!.textContent = 'Opcje nauki';
  document.getElementById('cloze-page-description')!.textContent = 'Wybierz powtórki albo określ liczbę nowych znaczeń.';
  document.getElementById('cloze-start-heading')!.textContent = 'Wybierz naukę';
  draft = null;
  if (pending) setError('Masz oczekującą odpowiedź. Wróć do bieżącego ćwiczenia, aby ponowić zapis odpowiedzi.');
  setBusy(true);
  void request('/api/today').then((today) => {
    if (!today || typeof today !== 'object' || !('activeAssignment' in today)) throw new Error('Niepoprawny stan ćwiczenia.');
    const active = today.activeAssignment;
    generationPending = active?.status === 'queued' || active?.status === 'running';
    if (generationPending) setStatus('Przygotowywanie ćwiczenia trwa.');
  }).catch(() => {
    generationPending = true;
    setError('Nie udało się sprawdzić stanu przygotowania ćwiczenia.');
  }).finally(() => setBusy(false));
}
if (startNewRequested && !optionsRequested) {
  shortcutPending = true; setBusy(busy);
  void (async () => {
    try {
    const updated = await loadOverview();
    if (pending) {
      if (assignmentId) { await load(); void sendPending(); }
      return;
    }
    if (assignmentId) {
      startPanel.hidden = true; exercisePanel.hidden = false;
      const currentAssignment = await load();
      if (!currentAssignment && assignmentId) return;
      if (currentAssignment && !currentAssignment.finished) return;
      assignmentId = null; localStorage.removeItem(assignmentKey);
    }
    try {
      const today = await request('/api/today');
      if (!today || typeof today !== 'object' || !('activeAssignment' in today)) throw new Error('Niepoprawny stan ćwiczenia.');
      const active = today.activeAssignment;
      if (active?.id) {
        assignmentId = active.id; localStorage.setItem(assignmentKey, active.id);
        startPanel.hidden = true; exercisePanel.hidden = false;
        await load();
        return;
      }
      if (updated && availableNew && !pending) { setReviewFlow(false); await startAssignment({ mode: 'new' }); }
    } catch (cause: any) { setError(`Nie udało się sprawdzić bieżącego ćwiczenia: ${cause.message}`); }
    } finally { shortcutPending = false; setBusy(busy); }
  })();
} else if (assignmentId && !optionsRequested) { startPanel.hidden = true; exercisePanel.hidden = false; void load().then(async (data) => {
  if (pending) void sendPending();
  else if (startReviewRequested && data?.status === 'ready' && data.finished) {
    await loadOverview();
    if (availableReview && !pending) { assignmentId = null; localStorage.removeItem(assignmentKey); void startAssignment({ mode: 'review' }); }
    else if (reviewFlow && !pending) await continueLearning();
  } else if (data?.finished && !pending) { await continueLearning(); }
  else if (resumeRequested) setStatus('Wznowiono ćwiczenie. Niezapisany tekst może nie być dostępny.');
}); }
if (!startNewRequested) void loadOverview().then(() => {
  if (!optionsRequested && startReviewRequested && !assignmentId && !pending && availableReview) void startAssignment({ mode: 'review' });
  else if (!optionsRequested && startReviewRequested && !assignmentId && !pending && availableNew) void continueLearning();
});
})();
