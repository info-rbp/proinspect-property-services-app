// npm run build && node tests/runtime/managed-intake.mjs --documents --browser
import assert from 'node:assert/strict';
export async function runRentalBrowser({ mf, call, token, documentsMode, temporaryMode }) {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  try {
    p.setDefaultTimeout(12000);
    p.on('pageerror', (e) => console.error('page', e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 180));
    });
    await p.route('**/*', async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.hostname !== 'localhost') return route.abort();
      if (url.pathname.startsWith('/assets/'))
        return route.fulfill({ path: 'apps/platform/build/client' + url.pathname });
      const res = await mf.dispatchFetch(req.url(), {
        method: req.method(),
        headers: await req.allHeaders(),
        body: req.postDataBuffer(),
        redirect: 'manual',
      });
      const headers = Object.fromEntries(res.headers);
      delete headers['content-encoding'];
      delete headers['content-length'];
      if (res.status >= 400) console.log(res.status, (await res.clone().text()).slice(0, 400));
      return route.fulfill({ status: res.status, headers, body: Buffer.from(await res.arrayBuffer()) });
    });
    const base = 'http://localhost/rental-application/' + token;
    const shot = async (name) => {
      await p.screenshot({
        path:
          'artifacts/rental-' +
          (documentsMode ? 'scanned' : temporaryMode ? 'temporary' : 'details') +
          '-' +
          name +
          '.png',
      });
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    };
    const btn = (name) => p.getByRole('button', { name }).click();
    const field = (name) => p.locator('[name="' + name + '"]');
    const advance = async (id) => {
      await btn('Save & continue');
      await p.waitForURL('**step=' + id);
    };
    const apply = 'http://localhost/properties-for-lease/residential/managed-synthetic/apply';
    await p.goto(apply, { waitUntil: 'networkidle' });
    const checkProperty = async () => {
      const card = p.getByRole('region', { name: 'Property overview' });
      assert.match(await card.innerText(), /Courtyard House/);
      assert.match(await card.innerText(), /\$650 \/ week/);
      assert.match(await card.innerText(), /3 bedrooms/);
      assert(await card.locator('img').evaluate((img) => img.naturalWidth > 0));
    };
    await checkProperty();
    await p.goto(base + '?listingId=unrelated', { waitUntil: 'networkidle' });
    await checkProperty();
    await shot('desktop');
    await p.setViewportSize({ width: 375, height: 840 });
    await shot('phone');
    await btn('Need help');
    await btn('Close');
    await field('dateOfBirth').fill('1990-01-01');
    await field('mobile').fill('0400000000');
    await field('currentAddress').fill('1 Fictional Avenue');
    await field('totalOccupants').fill('1');
    await field('petsProposed').selectOption('No');
    p.once('dialog', (dialog) => dialog.dismiss());
    await p.getByRole('link', { name: /Income$/ }).click();
    assert.equal(await field('mobile').inputValue(), '0400000000');
    await btn('Save & resume');
    await p.getByText(/Section saved/).waitFor();
    await p.goto(base, { waitUntil: 'networkidle' });
    await field('hasRentalHistory').selectOption('No');
    await field('noHistoryReason').fill('First tenancy');
    await advance('employment');
    await field('employmentType').selectOption('Student');
    await field('netIncome').fill('600');
    await field('netIncomePeriod').selectOption('Week');
    await advance('references');
    await field('reference1Name').fill('Synthetic Example');
    await advance('documents');
    await shot('documents');
    if (temporaryMode) {
      await field('file').setInputFiles({
        name: 'test.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4 simulated %%EOF'),
      });
      await btn('Upload privately');
      await p.getByText(/Awaiting manual antivirus review/).waitFor();
    } else if (documentsMode) {
      await field('file').setInputFiles({
        name: 'test.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4 simulated %%EOF'),
      });
      await btn('Upload securely');
      await p.getByText(/Security scan pending/).waitFor();
      await call('/__test/scan-dispatch', {});
      await p.getByText('Refresh document status').click();
      await p.getByText(/Security check passed/).waitFor();
    }
    if (!documentsMode && !temporaryMode) assert.equal(await field('file').count(), 0);
    await p.getByText('Review my application').click();
    await p.getByText('Your declaration', { exact: true }).waitFor();
    await shot('review');
    await field('inviteName').fill('Invited Adult');
    await field('inviteEmail').fill('invited@example.invalid');
    await field('adultConfirmed').check();
    await btn('Send private invitation');
    await p.getByText('Invited', { exact: true }).waitFor();
    await p.getByRole('button', { name: 'Remove', exact: true }).click();
    await p.getByText('Invited', { exact: true }).waitFor({ state: 'detached' });
    if (temporaryMode) await field('temporaryEvidenceConsent').check();
    for (const name of ['accurate', 'shareWithRepresentative', 'notAnAgreement', 'noticeAcknowledged'])
      await field(name).check();
    await btn('Complete my declaration');
    await btn('Submit application securely');
    await p.getByText('Application received', { exact: true }).waitFor();
    await shot('submitted');
    assert.equal((await call('/__test/page', { token })).status, 'submitted');
  } finally {
    await browser.close();
  }
}
