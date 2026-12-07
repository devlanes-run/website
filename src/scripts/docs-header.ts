// The docs header scrolls away with the page instead of staying fixed. The sidebar, the page
// outline and the outline's bar on narrow screens are fixed under it, so they need to know how
// much of it still shows: `--doc-header-shown`, from the header's height at the top of the page
// to 0 once it is out of view (docs.scss).
const docsHeader = document.querySelector<HTMLElement>('.page > header.header');

if (docsHeader) {
  const { dataset, style } = document.documentElement;
  let shown = -1;
  const update = (): void => {
    const next = Math.max(0, Math.round(docsHeader.offsetHeight - window.scrollY));
    if (next === shown) return;
    shown = next;
    style.setProperty('--doc-header-shown', `${next}px`);
  };
  dataset.headerScrolls = '';
  update();
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
}
