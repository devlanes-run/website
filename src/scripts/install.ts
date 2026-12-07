// Each control on the page keeps its own selection.
for (const installer of document.querySelectorAll<HTMLElement>('.install')) {
  const platforms = installer.querySelectorAll<HTMLButtonElement>('[data-os]');
  const methods = [...installer.querySelectorAll<HTMLButtonElement>('[data-method]')];
  const panels = installer.querySelectorAll<HTMLElement>('[data-install-panel]');
  const status = installer.querySelector<HTMLElement>('.install-status');
  const browser = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = browser.userAgentData?.platform ?? navigator.platform;
  const detected = /^win/i.test(platform)
    ? 'windows'
    : /linux/i.test(platform) && !/android/i.test(navigator.userAgent)
      ? 'linux'
      : 'macos';
  let os = detected;

  const offered = (button: HTMLButtonElement) =>
    (button.dataset.systems ?? '').split(' ').includes(os);

  function selectMethod(method: string) {
    for (const button of methods)
      button.setAttribute('aria-pressed', String(button.dataset.method === method));
    for (const panel of panels) panel.hidden = panel.dataset.installPanel !== method;
    if (status) status.textContent = '';
  }

  function showMethods() {
    for (const button of platforms)
      button.setAttribute('aria-pressed', String(button.dataset.os === os));
    for (const button of methods) button.hidden = !offered(button);
    // The markup lists each system's preferred method first.
    const available = methods.filter(offered);
    const preferred = available.find((button) => button.dataset.systems?.startsWith(os));
    selectMethod((preferred ?? available[0])?.dataset.method ?? 'npm');
  }

  for (const button of platforms)
    button.addEventListener('click', () => {
      os = button.dataset.os ?? 'macos';
      showMethods();
    });
  for (const button of methods)
    button.addEventListener('click', () => selectMethod(button.dataset.method ?? 'npm'));
  // The status line is for screen readers; the button shows the result itself for a moment.
  async function copy(button: HTMLButtonElement, code: HTMLElement, done: () => void) {
    try {
      await navigator.clipboard.writeText(code.textContent ?? '');
      if (status) status.textContent = button.dataset.copied ?? 'Copied.';
      done();
    } catch {
      getSelection()?.selectAllChildren(code);
      if (status) status.textContent = 'The text is selected; copy it with your keyboard.';
    }
  }

  for (const button of installer.querySelectorAll<HTMLButtonElement>('.install-copy')) {
    const code = button.closest('.install-command')?.querySelector('code');
    if (!code) continue;
    button.hidden = false;
    let reset: number | undefined;
    button.addEventListener('click', () =>
      copy(button, code, () => {
        button.textContent = 'Copied';
        clearTimeout(reset);
        reset = window.setTimeout(() => (button.textContent = 'Copy'), 2000);
      })
    );
  }

  // The prompt becomes one native button: its text, then the copy icon.
  const surface = installer.querySelector<HTMLElement>('.install-surface');
  const prompt = surface?.querySelector('code');
  if (surface && prompt) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = surface.className;
    button.dataset.copied = 'Prompt copied.';
    const name = document.createElement('span');
    name.className = 'install-visually-hidden';
    name.textContent = 'Copy prompt: ';
    button.append(name, ...surface.childNodes);
    surface.replaceWith(button);
    const hint = button.querySelector<HTMLElement>('.install-copy-hint');
    if (hint) hint.hidden = false;
    let reset: number | undefined;
    button.addEventListener('click', () =>
      copy(button, prompt, () => {
        button.dataset.state = 'copied';
        clearTimeout(reset);
        reset = window.setTimeout(() => delete button.dataset.state, 2000);
      })
    );
    // The bar's label copies too; the manual toggle beside it does not.
    installer.querySelector('.install-bar')?.addEventListener('click', () => button.click());
  }
  showMethods();
  installer.dataset.enhanced = 'true';
  const controls = installer.querySelector<HTMLElement>('.install-controls');
  if (controls) controls.hidden = false;
}
