(() => {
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
