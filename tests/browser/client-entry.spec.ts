import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

for (const [label, destination, heading] of [
  ['Client', '/workspaces', 'My ProInspect'],
  ['Tenant', '/start?flow=ONB-INV-CORE', 'Connect to your invitation'],
]) {
  test(label + ' sign-in returns to the correct entry without granting workspace access', async ({ page, request }) => {
    expect((await (await request.get('/api/health')).json()).environment).toBe('local');
    const email = randomUUID() + '@proinspect.test';
    await page.goto('/client');
    const entry = page.getByRole('link', { name: label + ' Sign In' });
    await expect(entry).toHaveAttribute('href', '/signin?returnTo=' + encodeURIComponent(destination));
    await entry.click();
    await page.locator('input[type=email]').fill(email);
    await page.getByRole('button', { name: 'Email sign-in link' }).click();
    await page.getByText('Continue with local sign-in').click();
    await expect(page.getByRole('heading', { name: 'Confirm it is you.' })).toBeVisible();
    await page.locator('input[type=email]').fill(email);
    await page.locator('form button.primary').click();
    await expect(page).toHaveURL(destination);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    const session = await page.request.get('/api/session');
    expect((await session.json()).workspaces).toEqual([]);
    expect((await page.request.get('/api/w/staff/operations')).status()).toBe(403);
  });
}

test('Admin Portal sends signed-out visitors to the protected staff sign-in flow', async ({ page }) => {
  await page.goto('/');
  const admin = page.getByRole('navigation', { name: 'Footer navigation' })
    .getByRole('link', { name: 'Admin Portal' });
  await expect(admin).toHaveAttribute('href', '/w/staff/operations');
  await admin.click();
  await expect(page).toHaveURL('/signin?returnTo=%2Fw%2Fstaff%2Foperations');
  await expect(page.getByLabel('Email address', { exact: true })).toBeVisible();
  expect((await page.request.get('/api/w/staff/operations')).status()).toBe(401);
});

test('design previews retain portal context and cannot submit credentials', async ({ page }) => {
  for (const label of ['Client Sign In', 'Tenant Sign In', 'Create a free client account']) {
    await page.goto('/client?preview=design');
    await page.getByRole('link', { name: label, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      label.startsWith('Create') ? 'Create your free account' : label,
    );
    if (label.startsWith('Create')) {
      await expect(page.locator('#email')).toBeDisabled();
      await expect(page.locator('form button')).toBeDisabled();
    } else {
      await expect(page.locator('#email')).toBeEnabled();
      await expect(page.locator('#password')).toBeEnabled();
      await expect(page.locator('form button[type=submit]')).toBeEnabled();
      const reveal = page.getByRole('button', {name: 'Show password', exact: true});
      await reveal.click();
      await expect(page.locator('#password')).toHaveAttribute('type', 'text');
      await expect(reveal).toHaveAttribute('aria-pressed', 'true');
      await reveal.click();
      await expect(page.locator('#password')).toHaveAttribute('type', 'password');
    }
    const response = await page.request.post(page.url(), { form: { email: 'preview@example.test' } });
    expect(response.status()).toBe(403);
  }
});

test('sample dashboards never grant a session or send a password', async ({ page }) => {
  test.skip(!process.env.DESIGN_DEMO_PASSWORD, 'Requires the design demo password');
  await page.goto('/signin');
  // A configured local server has its own database-backed demo accounts.
  if (await page.locator('#password').getAttribute('name')) await page.goto('/signin?preview=design');
  const posts: string[] = [];
  page.on('request', request => { if (request.method() === 'POST') posts.push(request.url()); });
  const submit = page.getByRole('button', {name:'Sign in',exact:true});
  await page.locator('#email').fill('client@proinspect.systems');
  await page.locator('#password').fill('incorrect');
  await submit.click();
  await expect(page.getByRole('alert')).toBeVisible();
  for (const [email, title] of [
    ['client@proinspect.systems', 'Your property overview'],
    ['tenant@proinspect.systems', 'Tenancy overview'],
    ['admin@proinspect.ystems', "Today's work"],
  ]) {
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(process.env.DESIGN_DEMO_PASSWORD!);
    await submit.click();
    await expect(page.getByRole('heading',{level:1})).toHaveText(title);
    await page.reload();
    await expect(page.getByRole('heading',{level:1})).toHaveText(title);
    expect((await page.request.get('/api/w/staff/operations')).status()).toBe(401);
    await page.getByRole('button',{name:'Sign out'}).click();
    await expect(page.locator('#password')).toHaveValue('');
  }
  expect(posts).toEqual([]);
});

for (const [role, heading, summary, sections] of [
  ['client', 'Your property overview', 'Workspace at a glance',
    ['My properties', 'Needs your attention', 'Upcoming appointments', 'Recent activity']],
  ['tenant', 'Tenancy overview', 'Tenancy at a glance',
    ['Open requests', 'My tenancy', 'Latest documents', 'Upcoming inspections']],
] as const) {
  test(`restored ${role} preview shows the correct dashboard on mobile and desktop`, async ({ page }) => {
    await page.addInitScript(email => {
      sessionStorage.setItem('proinspect:design-dashboard', email);
    }, role + '@proinspect.systems');
    await page.goto('/signin?preview=design');
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    const metrics = page.getByRole('navigation', { name: summary }).getByRole('link');
    await expect(metrics).toHaveCount(4);
    for (const name of sections) {
      await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
    }
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await metrics.first().click();
    await expect(page.getByText(/Linked pages are unavailable in this preview/)).toBeVisible();
  });
}
