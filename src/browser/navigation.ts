(() => {
  const topbar = document.querySelector<HTMLElement>('.topbar');
  if (topbar) {
    const updateTopbarHeight = () => document.documentElement.style.setProperty('--topbar-height', `${topbar.getBoundingClientRect().height}px`);
    updateTopbarHeight();
    window.addEventListener('resize', updateTopbarHeight);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(updateTopbarHeight).observe(topbar);
  }
  for (const nav of document.querySelectorAll<HTMLElement>('.page-nav')) {
    const menus = Array.from(nav.querySelectorAll<HTMLDetailsElement>('details.lexical-menu'));
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'mobile-nav-toggle';
    toggle.setAttribute('aria-label', 'Otwórz menu');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.textContent = '☰';
    nav.classList.add('mobile-nav-ready');
    nav.before(toggle);
    const closeMobileMenu = () => {
      nav.classList.remove('mobile-nav-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Otwórz menu');
    };
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('mobile-nav-open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Zamknij menu' : 'Otwórz menu');
      if (!open) for (const menu of menus) menu.open = false;
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !nav.classList.contains('mobile-nav-open')) return;
      if (!(event.target instanceof Node) || (!nav.contains(event.target) && event.target !== toggle)) return;
      closeMobileMenu();
      toggle.focus();
      event.preventDefault();
    });
    for (const menu of menus) {
      menu.querySelector('summary')?.addEventListener('click', () => {
        for (const other of menus) if (other !== menu) other.open = false;
      });
    }
    document.addEventListener('click', (event) => {
      if (event.target instanceof Node && !nav.contains(event.target) && event.target !== toggle) {
        for (const menu of menus) menu.open = false;
        closeMobileMenu();
      }
    });
    nav.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      const focusedMenu = event.target instanceof Element ? event.target.closest<HTMLDetailsElement>('details.lexical-menu') : null;
      const openMenu = focusedMenu?.open ? focusedMenu : menus.find((menu) => menu.open);
      if (!openMenu) return;
      for (const menu of menus) menu.open = false;
      openMenu.querySelector<HTMLElement>('summary')?.focus();
      event.preventDefault();
    });
  }
})();

(() => {
  // iOS exposes this flag only for Home Screen web apps; other browsers retain their own gesture.
  if ((navigator as Navigator & { standalone?: boolean }).standalone !== true) return;
  const indicator = document.createElement('div');
  indicator.className = 'pull-refresh-indicator';
  indicator.hidden = true;
  indicator.setAttribute('role', 'status');
  indicator.setAttribute('aria-live', 'polite');
  document.body.append(indicator);

  const threshold = 80;
  let start: { x: number; y: number } | null = null;
  let ready = false;
  function reset() { start = null; ready = false; indicator.hidden = true; }
  function withinScrollable(target: EventTarget | null): boolean {
    for (let node = target instanceof Element ? target : null; node && node !== document.body; node = node.parentElement) {
      const overflow = getComputedStyle(node).overflowY;
      if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight) return true;
    }
    return false;
  }
  document.addEventListener('touchstart', (event) => {
    reset();
    if (event.touches.length !== 1 || window.scrollY > 0 || document.querySelector('dialog[open]') || withinScrollable(event.target)) return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, button, a, [contenteditable="true"]')) return;
    start = { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }, { passive: true });
  document.addEventListener('touchmove', (event) => {
    if (!start) return;
    if (event.touches.length !== 1 || window.scrollY > 0) { reset(); return; }
    const dx = event.touches[0].clientX - start.x;
    const dy = event.touches[0].clientY - start.y;
    if (dy <= 0 || Math.abs(dx) > dy) { reset(); return; }
    ready = dy >= threshold;
    indicator.textContent = ready ? 'Puść, aby odświeżyć' : 'Przeciągnij, aby odświeżyć';
    indicator.hidden = false;
  }, { passive: true });
  document.addEventListener('touchend', () => {
    if (start && ready && window.scrollY <= 0) { indicator.textContent = 'Odświeżanie…'; window.location.reload(); return; }
    reset();
  }, { passive: true });
  document.addEventListener('touchcancel', reset, { passive: true });
})();
