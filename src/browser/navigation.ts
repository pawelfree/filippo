(() => {
  for (const nav of document.querySelectorAll<HTMLElement>('.page-nav')) {
    const menus = Array.from(nav.querySelectorAll<HTMLDetailsElement>('details.lexical-menu'));
    for (const menu of menus) {
      menu.querySelector('summary')?.addEventListener('click', () => {
        for (const other of menus) if (other !== menu) other.open = false;
      });
    }
    document.addEventListener('click', (event) => {
      if (event.target instanceof Node && !nav.contains(event.target)) {
        for (const menu of menus) menu.open = false;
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
