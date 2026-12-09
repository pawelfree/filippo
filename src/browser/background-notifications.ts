(() => {
  const storageKey = 'filippo.exercise-background.last-notification';
  let visibleTimer: number | undefined;
  async function check() {
    try {
      const response = await fetch('/api/cloze/background-errors');
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
      const items = await response.json();
      const newest = Array.isArray(items) ? items[0] : null;
      if (!newest || typeof newest.id !== 'string' || localStorage.getItem(storageKey) === newest.id) return;
      localStorage.setItem(storageKey, newest.id);
      let notice = document.getElementById('background-generation-notice');
      if (!notice) {
        notice = document.createElement('div'); notice.id = 'background-generation-notice';
        notice.className = 'background-generation-notice'; notice.setAttribute('role', 'status'); notice.setAttribute('aria-live', 'polite');
        document.body.append(notice);
      }
      notice.textContent = 'Nie udało się przygotować części ćwiczeń w tle. Spróbujemy ponownie automatycznie.';
      notice.hidden = false;
      if (visibleTimer) clearTimeout(visibleTimer);
      visibleTimer = window.setTimeout(() => { notice!.hidden = true; }, 8000);
    } catch { /* Notification polling must not interrupt learning. */ }
  }
  void check();
  window.setInterval(() => { void check(); }, 30_000);
})();
