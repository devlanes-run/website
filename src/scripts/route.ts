// The first fold's browser: its tabs are the lanes of myapp. Picking one shows that lane's page
// and lights the way its request takes. The extension's button opens its popup, which lists the
// same lanes. Until the visitor touches the picture, the tabs take turns.
for (const route of document.querySelectorAll<HTMLElement>('[data-route]')) {
  const tabs = [...route.querySelectorAll<HTMLButtonElement>('[data-route-tab]')];
  const picks = [...route.querySelectorAll<HTMLButtonElement>('[data-route-pick]')];
  const shown = route.querySelectorAll<HTMLElement>('[data-route-show]');
  const extension = route.querySelector<HTMLButtonElement>('[data-route-extension]');
  const popup = route.querySelector<HTMLElement>('.browser-popup');

  const select = (lane: string): void => {
    route.dataset.lane = lane;
    for (const tab of tabs) {
      const on = tab.dataset.routeTab === lane;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
    }
    for (const pick of picks) {
      pick.setAttribute('aria-current', String(pick.dataset.routePick === lane));
    }
    for (const element of shown) element.hidden = element.dataset.routeShow !== lane;
  };

  const togglePopup = (open: boolean): void => {
    if (!popup || !extension) return;
    popup.hidden = !open;
    extension.setAttribute('aria-expanded', String(open));
  };

  // The tour stops for good at the first sign of the visitor.
  let touring = true;
  const stop = (): void => {
    touring = false;
  };
  route.addEventListener('pointerdown', stop);
  route.addEventListener('focusin', stop);

  for (const tab of tabs) {
    tab.addEventListener('click', () => select(tab.dataset.routeTab ?? '0'));
    tab.addEventListener('keydown', (event) => {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      const next = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length];
      if (!next) return;
      next.focus();
      select(next.dataset.routeTab ?? '0');
    });
  }

  extension?.addEventListener('click', () => togglePopup(Boolean(popup?.hidden)));
  for (const pick of picks) {
    pick.addEventListener('click', () => {
      select(pick.dataset.routePick ?? '0');
      togglePopup(false);
      extension?.focus();
    });
  }
  route.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || popup?.hidden) return;
    togglePopup(false);
    extension?.focus();
  });
  document.addEventListener('click', (event) => {
    const target = event.target;
    if (popup?.hidden || !(target instanceof Node)) return;
    if (!popup?.contains(target) && !extension?.contains(target)) togglePopup(false);
  });

  let visible = false;
  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
  }).observe(route);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!still) {
    setInterval(() => {
      const paused = document.documentElement.dataset.motion === 'paused';
      if (!touring || !visible || paused || document.hidden) return;
      const current = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
      const next = tabs[(current + 1) % tabs.length];
      if (next) select(next.dataset.routeTab ?? '0');
    }, 4500);
  }
}
