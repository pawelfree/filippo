(() => {
  const form = document.getElementById('daily-plan-form') as HTMLFormElement;
  if (form.closest<HTMLElement>('[data-admin-view]')?.hidden) return;
  const input = document.getElementById('daily-plan-limit') as HTMLInputElement;
  const save = document.getElementById('daily-plan-save') as HTMLButtonElement;
  const retry = document.getElementById('daily-plan-retry') as HTMLButtonElement;
  const message = document.getElementById('daily-plan-message')!;
  let busy = false;

  async function load() {
    if (busy) return;
    busy = true; input.disabled = true; save.disabled = true; retry.hidden = true;
    message.textContent = 'Wczytywanie ustawienia…';
    try {
      const response = await fetch('/api/study/daily-settings');
      if (!response.ok) throw new Error('Nie udało się wczytać ustawienia.');
      const data = await response.json();
      if (!Number.isSafeInteger(data.dailyLimit) || data.dailyLimit < 1 || data.dailyLimit > 50) throw new Error('Otrzymano nieprawidłową liczbę znaczeń.');
      input.value = String(data.dailyLimit); input.disabled = false; save.disabled = false; message.textContent = '';
    } catch (error) { message.textContent = error instanceof Error ? error.message : 'Nie udało się wczytać ustawienia.'; retry.hidden = false; }
    finally { busy = false; }
  }

  input.addEventListener('input', () => {
    if (input.value !== '' && Number(input.value) > 50) input.value = '50';
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || !form.reportValidity()) return;
    busy = true; input.disabled = true; save.disabled = true;
    try {
      const response = await fetch('/api/study/daily-settings', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dailyLimit: Number(input.value) }) });
      if (!response.ok) throw new Error('Nie udało się zapisać ustawienia. Spróbuj ponownie.');
      const saved = await response.json();
      if (!Number.isSafeInteger(saved.dailyLimit) || saved.dailyLimit < 1 || saved.dailyLimit > 50) throw new Error('Otrzymano nieprawidłową liczbę znaczeń.');
      input.value = String(saved.dailyLimit);
      message.textContent = 'Zapisano. Nowa liczba obowiązuje od jutra.';
    } catch (error) { message.textContent = error instanceof Error ? error.message : 'Nie udało się zapisać ustawienia.'; }
    finally { busy = false; input.disabled = false; save.disabled = false; }
  });
  retry.addEventListener('click', () => { void load(); });
  void load();
})();
