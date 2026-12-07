import { expect, type Page, test } from '@playwright/test';

// The landing page has two controls, the hero's and the closing's; the tests drive the first.
const control = '#install';

// The commands sit in a closed disclosure under the agent prompt.
async function installYourself(page: Page, root = control) {
  await page.locator(root).getByText('Install it yourself', { exact: true }).click();
}

const systems = [
  {
    platform: 'macOS',
    method: '#install-brew',
    shown: ['Homebrew', 'Shell script', 'npm', 'uv', 'cargo binstall'],
    hidden: ['PowerShell', 'WSL']
  },
  {
    platform: 'Linux',
    method: '#install-script',
    shown: ['Homebrew', 'Shell script', 'npm', 'uv', 'cargo binstall'],
    hidden: ['PowerShell', 'WSL']
  },
  {
    platform: 'Windows',
    method: '#install-powershell',
    shown: ['PowerShell', 'WSL', 'npm', 'uv', 'cargo binstall'],
    hidden: ['Homebrew', 'Shell script']
  }
];

for (const { platform, method, shown, hidden } of systems) {
  test(`detects ${platform} and offers only its install methods`, async ({ page }) => {
    await page.addInitScript((platform) => {
      Object.defineProperty(navigator, 'userAgentData', { value: { platform } });
    }, platform);
    await page.goto('/');
    await installYourself(page);
    await expect(
      page.locator(control).getByRole('button', { name: platform, exact: true })
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator(method)).toBeVisible();
    const methods = page.locator(control).getByRole('group', { name: 'Install method' });
    for (const name of shown)
      await expect(methods.getByRole('button', { name, exact: true })).toBeVisible();
    for (const name of hidden)
      await expect(methods.getByRole('button', { name, exact: true })).toBeHidden();
  });
}

test('switching to Windows shows the PowerShell installer', async ({ page }) => {
  await page.goto('/');
  await installYourself(page);
  await page.locator(control).getByRole('button', { name: 'Windows', exact: true }).click();
  await expect(page.locator('#install-powershell')).toContainText(
    'irm https://devlanes.run/install.ps1 | iex'
  );
  await expect(page.locator('#install-powershell .install-prompt')).toHaveText('PS>');
  await page.locator(control).getByRole('button', { name: 'macOS', exact: true }).click();
  await expect(page.locator('#install-brew')).toBeVisible();
});

test('copies the agent prompt, swaps it for the commands and back from the keyboard', async ({
  page,
  context
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  const installer = page.locator(control);
  const prompt = 'Use https://devlanes.run/SKILL.md to install devlanes and run this repo with it.';
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
  // The whole prompt is one button, named by its text.
  const copyPrompt = installer.getByRole('button', { name: `Copy prompt: ${prompt}` });
  await expect(installer.getByRole('group', { name: 'Install method' })).toBeHidden();
  await copyPrompt.focus();
  await page.keyboard.press('Enter');
  await expect(installer.getByRole('status')).toHaveText('Prompt copied.');
  expect(await clipboard()).toBe(prompt);
  // The bar's label copies too, and the toggle beside it does not.
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await installer.getByText('Paste into your agent', { exact: true }).click();
  await expect.poll(clipboard).toBe(prompt);
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await installer.getByText('Install it yourself', { exact: true }).click();
  await expect(installer.getByRole('group', { name: 'Install method' })).toBeVisible();
  expect(await clipboard()).toBe('');
  await installer.getByText('Back to the agent prompt', { exact: true }).click();
  await copyPrompt.press('Tab');
  const summary = installer.locator('summary');
  await expect(summary).toBeFocused();
  await expect(summary).toHaveText('Install it yourself', { useInnerText: true });
  await page.keyboard.press('Enter');
  await expect(installer.getByRole('group', { name: 'Install method' })).toBeVisible();
  await expect(copyPrompt).toBeHidden();
  await expect(summary).toHaveText('Back to the agent prompt', { useInnerText: true });
  await page.keyboard.press('Enter');
  await expect(copyPrompt).toBeVisible();
  await expect(installer.getByRole('group', { name: 'Install method' })).toBeHidden();
});

test('switches install methods and copies only the selected command', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await installYourself(page);
  // Playwright's desktop Chrome profile reports Windows, so pick a system explicitly.
  await page.locator(control).getByRole('button', { name: 'Linux', exact: true }).click();
  await page.locator(control).getByRole('button', { name: 'npm', exact: true }).click();
  await expect(page.locator('#install-npm')).toBeVisible();
  await page.locator(control).getByRole('button', { name: 'Copy npm install command' }).click();
  await expect(page.locator(control).getByRole('status')).toHaveText('Command copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('npm install -g devlanes');
  await page.locator(control).getByRole('button', { name: 'uv', exact: true }).click();
  await expect(page.locator('#install-uv')).toBeVisible();
  await expect(page.locator('#install-npm')).toBeHidden();
  await page.locator(control).getByRole('button', { name: 'Copy uv install command' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'uv tool install devlanes'
  );
  await page.locator(control).getByRole('button', { name: 'cargo binstall', exact: true }).click();
  await expect(page.locator('#install-cargo')).toContainText(
    'cargo binstall --git https://github.com/devlanes-run/devlanes devlanes'
  );
  await expect(page.locator('#install-npm')).toBeHidden();
  // The control at the end of the page shows its commands at once, keeps its own selection and
  // fits a phone.
  await page.setViewportSize({ width: 375, height: 812 });
  const closing = page.locator('#install-again');
  await closing.getByRole('button', { name: 'Linux', exact: true }).click();
  await closing.getByRole('button', { name: 'Shell script', exact: true }).click();
  await expect(page.locator('#install-again-script')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
