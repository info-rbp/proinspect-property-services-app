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
