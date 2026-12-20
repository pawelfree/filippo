(() => {
  const settingsTargets = new Set(['daily-settings-heading', 'admin-reset-heading', 'fsrs-config-heading', 'verification-heading', 'exercise-unresolved-heading']);
  const params = new URLSearchParams(location.search);
  const requested = params.get('view');
  const view = requested === 'settings' || (!requested && settingsTargets.has(location.hash.slice(1))) ? 'settings' : 'reports';
  for (const section of document.querySelectorAll<HTMLElement>('[data-admin-view]')) section.hidden = section.dataset.adminView !== view;
  const title = document.querySelector<HTMLElement>('.intro .eyebrow');
  if (title) title.textContent = view === 'settings' ? 'Ustawienia' : 'Raporty';
  const current = [...document.querySelectorAll<HTMLAnchorElement>('.page-nav a')].find(link => link.getAttribute('href') === `/cloze-generation.html?view=${view}`);
  current?.setAttribute('aria-current', 'page');
  if (location.hash) requestAnimationFrame(() => { document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView?.(); });
})();
