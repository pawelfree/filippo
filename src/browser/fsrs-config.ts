(() => {
  const form = document.querySelector<HTMLFormElement>('#fsrs-form')!;
  const version = document.querySelector<HTMLElement>('#fsrs-version')!;
  const error = document.querySelector<HTMLElement>('#fsrs-error')!;
  const field = (id: string) => document.getElementById(id) as HTMLInputElement;
  const textFields = ['maximumInterval', 'graduatingInterval'];
  const checks = ['enableShortTerm', 'enableFuzz', 'clearStatsOnForget', 'allowModelOverride'];
  function display(data: any) {
    const effective = data.effective;
    version.textContent = `Model ${data.modelVersion} · wersja ustawień ${data.revision}`;
    field('desiredRetention').value = String(effective.desiredRetention[3]);
    for (const id of textFields) field(id).value = String(effective[id]);
    for (const id of checks) field(id).checked = effective[id];
    for (const id of ['learningSteps', 'relearningSteps', 'weights']) field(id).value = effective[id].join(', ');
    error.hidden = true;
    form.hidden = false;
  }
  function fail(message: string) { error.textContent = message; error.hidden = false; }
  async function responseData(response: Response) {
    const type = response.headers?.get('content-type');
    if (type && !type.includes('application/json')) throw new Error('Działający serwer nie obsługuje ustawień FSRS. Uruchom ponownie aplikację.');
    const data = await response.json();
    if (!response.ok) throw new Error(typeof data.message === 'string' ? data.message : 'Nie udało się zapisać ustawień.');
    return data;
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const steps = (id: string) => field(id).value.trim() ? field(id).value.split(',').map((x) => x.trim()) : [];
    const weights = field('weights').value.split(',').map((x) => x.trim());
    if (weights.length !== 34 || weights.some((x) => !x || !Number.isFinite(Number(x)))) { fail('Podaj 34 poprawne liczby jako wagi modelu.'); return; }
    const overrides: Record<string, unknown> = {
      desiredRetention: Number(field('desiredRetention').value), maximumInterval: Number(field('maximumInterval').value),
      graduatingInterval: Number(field('graduatingInterval').value), learningSteps: steps('learningSteps'),
      relearningSteps: steps('relearningSteps'), weights: weights.map(Number),
    };
    for (const id of checks) overrides[id] = field(id).checked;
    const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
    button.disabled = true;
    try {
      const response = await fetch('/api/fsrs/config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ overrides }) });
      display(await responseData(response));
      version.textContent += ' · Ustawienia zapisane.';
    } catch (e) { fail(e instanceof Error ? e.message : 'Nie udało się zapisać ustawień.'); }
    finally { button.disabled = false; }
  });
  const optimize = document.querySelector<HTMLButtonElement>('#fsrs-optimize')!;
  const apply = document.querySelector<HTMLButtonElement>('#fsrs-optimize-apply')!;
  const result = document.querySelector<HTMLElement>('#fsrs-optimize-result')!;
  const status = document.querySelector<HTMLElement>('#fsrs-optimize-status')!;
  let proposal: { revision: number; weights: number[] } | null = null;
  optimize.addEventListener('click', async () => {
    optimize.disabled = true; apply.disabled = true; result.hidden = true; proposal = null;
    status.textContent = 'Analizowanie historii…';
    try {
      const data = await responseData(await fetch('/api/fsrs/optimization/analyze', { method: 'POST' }));
      proposal = { revision: data.revision, weights: data.weights };
      document.querySelector<HTMLElement>('#fsrs-optimize-summary')!.textContent = `Historia: ${data.reviews} ocen dla ${data.cards} znaczeń. Dopasowanie: ${data.trainCount} powtórek; porównanie: ${data.testCount} późniejszych powtórek.`;
      const delta = data.before - data.after;
      const description = Math.abs(delta) < 0.0001 ? 'Wyniki są bardzo zbliżone.' : delta > 0 ? 'Proponowane parametry lepiej przewidywały odpowiedzi w części kontrolnej.' : 'Obecne parametry lepiej przewidywały odpowiedzi w części kontrolnej.';
      document.querySelector<HTMLElement>('#fsrs-optimize-comparison')!.textContent = `${description} Błąd przewidywania (mniej znaczy lepiej): obecne ${data.before.toFixed(4)}, proponowane ${data.after.toFixed(4)}.`;
      result.hidden = false; apply.disabled = false; status.textContent = '';
    } catch (e) { status.textContent = e instanceof Error ? e.message : 'Nie udało się przeanalizować historii.'; }
    finally { optimize.disabled = false; }
  });
  apply.addEventListener('click', async () => {
    if (!proposal) return;
    apply.disabled = true; optimize.disabled = true; status.textContent = 'Zapisywanie parametrów…';
    try {
      await responseData(await fetch('/api/fsrs/optimization/apply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(proposal) }));
      const updated = await responseData(await fetch('/api/fsrs/config'));
      field('weights').value = updated.effective.weights.join(', ');
      version.textContent = `Model ${updated.modelVersion} · wersja ustawień ${updated.revision}`;
      proposal = null; result.hidden = true; status.textContent = 'Zapisano proponowane parametry.';
    } catch (e) { status.textContent = e instanceof Error ? e.message : 'Nie udało się zapisać parametrów.'; }
    finally { apply.disabled = false; optimize.disabled = false; }
  });
  void fetch('/api/fsrs/config').then(responseData).then(display).catch((e) => { version.textContent = ''; fail(e instanceof Error ? e.message : 'Nie udało się połączyć z serwerem.'); });
})();
