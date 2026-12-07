import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('https://metrics.arthur.one/**', (route) => route.fulfill({ body: '' }));
});

test('product content, themes and anchors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Run your stack anywhere. Open it on localhost.'
  );
  await expect(page.locator('.hero strong')).toHaveCount(0);
  await expect(page.locator('.hero .install-channel')).toHaveCount(0);
  // The first fold's browser: its tabs are the lanes, and they switch from the keyboard. The
  // tab for main shows the laptop's own lane and takes the box out of the request's way.
  const route = page.locator('#checkout [data-route]');
  const address = route.locator('.browser-address');
  await expect(address).toHaveText('https://myapp1.localhost/checkout', { useInnerText: true });
  await route.getByRole('tab', { name: /myapp1\.localhost/ }).focus();
  await page.keyboard.press('ArrowLeft');
  const main = route.getByRole('tab', { name: /myapp\.localhost/ });
  await expect(main).toBeFocused();
  await expect(main).toHaveAttribute('aria-selected', 'true');
  await expect(address).toHaveText('https://myapp.localhost/checkout', { useInnerText: true });
  await expect(route.getByRole('tabpanel')).toContainText('running on your laptop');
  await expect(route).toHaveAttribute('data-lane', '0');
  await expect(page.locator('#open-source')).toContainText('Apache-2.0');
  await expect(page.locator('.site-header #motion')).toHaveCount(0);
  await expect(page.locator('#theme svg')).toHaveCount(2);
  // The sign holds the road scene and the install control; a second control ends the page.
  await expect(page.locator('.sign [data-road-scene]')).toHaveCount(1);
  await expect(page.locator('.hero #install')).toHaveCount(1);
  await expect(page.locator('.closing #install-again')).toHaveCount(1);
  await expect(page.locator('.closing #install-again-npm')).toContainText('npm install -g');
  // Every fold links to its own page.
  for (const [id, href] of [
    ['checkout', '/why/'],
    ['lanes', '/lanes/'],
    ['agents', '/agents/']
  ] as const) {
    await expect(page.locator(`#${id} a.more`)).toHaveAttribute('href', href);
  }
  // Fold headings link to their fold, so a section can be shared by URL.
  await expect(page.locator('#lanes h2 a')).toHaveAttribute('href', '#lanes');
  await expect(page.locator('.site-footer nav a[href="/remote/"]')).toHaveCount(1);
  await expect(page.locator('body')).not.toContainText('myapp-1.localhost');
  await page.locator('#theme').click();
  const theme = await page.locator('html').getAttribute('data-theme');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme ?? 'dark');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://devlanes.run/'
  );
  for (const href of await page
    .locator('a[href^="#"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')))) {
    expect(href).not.toBe('#');
    await expect(page.locator(href ?? '')).toHaveCount(1);
  }
  expect(errors).toEqual([]);
});

test('feature pages share the layout and link back', async ({ page }) => {
  for (const [path, title] of [
    ['/lanes/', 'Lanes'],
    ['/remote/', 'Remote boxes'],
    ['/agents/', 'Coding agents']
  ] as const) {
    await page.goto(path);
    await expect(page).toHaveTitle(`${title} | devlanes`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://devlanes.run${path}`
    );
    await expect(page.locator('.site-header nav a[aria-current="page"]')).toHaveAttribute(
      'href',
      path
    );
    await expect(page.locator('.sign')).toHaveCount(0);
    await expect(page.locator('#install')).toHaveCount(1);
  }
  // The MCP App card on the agents page is the released card in a frame, which draws the lane
  // only when the page's data still has what that release reads. It loads once it is near.
  await page.locator('#mcp').scrollIntoViewIfNeeded();
  await expect(page.frameLocator('#mcp iframe').getByText('feat/checkout')).toBeVisible();
  // The remote page describes the synced release: peer-to-peer pairing, its SSH fallback and
  // the docs page for it appear together or not at all, so a stable build never promises them.
  await page.goto('/remote/');
  const direct = await page.locator('a[href="/docs/how-to/remote/connect-over-ssh/"]').count();
  await expect(page.locator('#ssh')).toHaveCount(direct);
  await expect(page.locator('#pair')).toContainText(
    direct ? 'devlanes remote connect <pairing-code>' : 'devlanes remote connect <box> --code'
  );
});

test('motion pauses and honours reduced motion', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'running');
  await page.locator('#motion').click();
  await expect(page.locator('#motion')).toHaveText('Play motion');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused');
  await page.locator('#motion').click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'running');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('#motion')).toHaveText('Play motion');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused');
});

test('mobile has no page-wide overflow and remains usable without JavaScript', async ({
  browser,
  page
}) => {
  for (const path of ['/', '/lanes/', '/remote/', '/agents/']) {
    await page.setViewportSize({ width: 320, height: 812 });
    await page.goto(path);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
  }
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  const context = await browser.newContext({ javaScriptEnabled: false });
  const staticPage = await context.newPage();
  await staticPage.goto('http://127.0.0.1:4321/');
  await expect(staticPage.getByRole('heading', { level: 1 })).toBeVisible();
  // Without JavaScript the agent prompt shows, and the disclosure still opens on an install
  // script for each system and a link to the other methods.
  await expect(staticPage.locator('#install .install-agent code')).toBeVisible();
  await expect(staticPage.locator('#install .install-agent')).toContainText(
    'https://devlanes.run/SKILL.md'
  );
  // Plain text the visitor can select, not a button that does nothing.
  await expect(staticPage.locator('#install .install-agent button')).toHaveCount(0);
  await staticPage.locator('#install').getByText('Install it yourself', { exact: true }).click();
  await expect(staticPage.locator('#install-script')).toContainText('curl -fsSL');
  await expect(staticPage.locator('#install-script')).toBeVisible();
  await expect(staticPage.locator('#install-powershell')).toBeVisible();
  await expect(staticPage.locator('#install-npm')).toBeHidden();
  await expect(staticPage.locator('#install .install-docs a')).toHaveAttribute(
    'href',
    '/docs/install/'
  );
  await expect(staticPage.locator('[data-tui-static]')).toBeVisible();
  await expect(staticPage.locator('#motion')).toBeHidden();
  await context.close();
});
