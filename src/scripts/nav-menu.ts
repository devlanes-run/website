// The Product menu is a native <details>. This closes it the way a menu closes: on Escape (with
// focus back on its button), on a click outside it and when focus leaves it.
for (const menu of document.querySelectorAll<HTMLDetailsElement>('[data-nav-menu]')) {
  const summary = menu.querySelector('summary');
  menu.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menu.open) return;
    menu.open = false;
    summary?.focus();
  });
  document.addEventListener('click', (event) => {
    if (menu.open && event.target instanceof Node && !menu.contains(event.target)) {
      menu.open = false;
    }
  });
  menu.addEventListener('focusout', (event) => {
    const next = event.relatedTarget;
    if (menu.open && next instanceof Node && !menu.contains(next)) menu.open = false;
  });
}
