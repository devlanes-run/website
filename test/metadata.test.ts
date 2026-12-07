import { expect, test } from '@playwright/test';

test('generated crawler documents and assets are available', async ({ request }) => {
  // The feature pages have a Markdown twin; the home page, which is pictures, has none.
  expect((await request.get('/why.md')).ok()).toBe(true);
  expect((await request.get('/index.md')).status()).toBe(404);
  const llms = await (await request.get('/llms.txt')).text();
  expect(llms).toContain('https://devlanes.run/SKILL.md');
  expect(llms).toContain('https://devlanes.run/why.md');
  // llms.txt lists the examples from the catalogue; their twins come from the synced READMEs.
  const examples = [...llms.matchAll(/\(https:\/\/devlanes\.run(\/examples[\w/-]*\.md)\)/g)];
  expect(examples.length).toBeGreaterThan(1);
  for (const [, path = ''] of examples) expect((await request.get(path)).ok(), path).toBe(true);
  const full = await request.get('/llms-full.txt');
  expect(await full.text()).toContain('url: https://devlanes.run/docs/reference/config/');
  const sitemap = await request.get('/sitemap-0.xml');
  const urls = await sitemap.text();
  expect(urls).toContain('https://devlanes.run/');
  expect(urls).toContain('https://devlanes.run/docs/');
  expect(urls).toContain('https://devlanes.run/lanes/');
  for (const name of ['schema.json', 'user-schema.json']) {
    const path = `/v1/${name}`;
    const id = `https://devlanes.run${path}`;
    const schema = await request.get(path);
    expect(schema.ok(), path).toBe(true);
    expect((await schema.json()).$id).toBe(id);
  }
  expect(await (await request.get('/install.sh')).text()).toMatch(/^#!/);
  const robots = await request.get('/robots.txt');
  expect(await robots.text()).toContain('Allow: /');
  expect((await request.get('/icons/1-stagger/favicon.svg')).status()).toBe(404);
  for (const path of [
    '/assets/logo-badge-square.svg',
    '/assets/logo-badge-square.png',
    '/assets/fileicon.svg',
    '/assets/banner.svg',
    '/assets/og.png',
    '/favicon.svg',
    '/social.png'
  ]) {
    expect((await request.get(path)).ok(), path).toBe(true);
  }
});

// The docs come from another repository: a release that moves a page again would leave a
// redirect pointing at a 404, and nobody visits the old paths to notice.
test('every redirect of a moved page lands on a page', async ({ request }) => {
  const rules = (await (await request.get('/_redirects')).text())
    .split('\n')
    .filter((line) => line.startsWith('/'));
  const destinations = new Set(rules.map((rule) => rule.split(' ')[1] ?? ''));
  expect(destinations.size).toBeGreaterThan(0);
  for (const path of destinations) expect((await request.get(path)).ok(), path).toBe(true);
});

test('social metadata, structured data and analytics are emitted', async ({ page }) => {
  await page.route('https://metrics.arthur.one/**', (route) => route.fulfill({ body: '' }));
  await page.goto('/');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://devlanes.run/social.png'
  );

  const json = await page.locator('script[type="application/ld+json"]').textContent();
  const data = JSON.parse(json ?? '{}');
  expect(data['@graph'].map((node: { '@type': string }) => node['@type'])).toEqual([
    'WebSite',
    'SoftwareApplication'
  ]);
  await expect(
    page.locator('script[src="https://metrics.arthur.one/js/pa-3pDH1YhCzpfClRVGg57Ha.js"]')
  ).toHaveAttribute('async', '');
});
