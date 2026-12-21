import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

test('entry choices are unique and preserve one-off inspection intent', async () => {
  const { ENTRY_CHOICES, INVITATION_CHOICES, entryPath, withIntent } = await import(
    '../packages/onboarding/entry.ts'
  );
  const ids = [...ENTRY_CHOICES, ...INVITATION_CHOICES].map(choice => choice.id);
  assert.equal(new Set(ids).size, ids.length, `duplicate entry flow ids: ${ids.join(', ')}`);
  assert.equal(
    entryPath('ONB-RES-OWNER', 'routine-inspection', 'one_off_inspection'),
    '/start?flow=ONB-RES-OWNER&service=routine-inspection&intent=one_off_inspection',
  );
  assert.equal(withIntent('/start', 'one_off_inspection'), '/start?intent=one_off_inspection');
  assert.equal(withIntent('/start', 'unknown'), '/start');
  assert.ok(
    read('apps/platform/app/routes/start.tsx').includes("intent === 'one_off_inspection'"),
    'start route should surface the one-off inspection intent',
  );
});

test('website calculators use string editing state with onBlur clamping', () => {
  const src = read('apps/marketing/app/components/website-plans.tsx');
  assert.ok(src.includes('const [roomsRaw, setRoomsRaw] = useState'), 'roomsRaw string state expected');
  assert.ok(src.includes('onChange={(e) => setRoomsRaw(e.target.value)}'), 'rooms onChange should store raw text');
  assert.ok(
    src.includes('onBlur={() => setRoomsRaw(String(clampInt(roomsRaw, 1, 100, 1)))}'),
    'rooms should clamp onBlur',
  );
  assert.ok(src.includes('onChange={(e) => setRentRaw(e.target.value)}'), 'rent onChange should store raw text');
  assert.ok(
    src.includes('onBlur={() => setRentRaw(String(clampMoney(rentRaw, 0, 1000000, 0)))}'),
    'rent should clamp onBlur',
  );
  assert.ok(
    !/onChange=\{\(e\)\s*=>\s*set\w+\(integer\(/.test(src),
    'calculators must not clamp via integer() directly inside onChange',
  );
});

test('booking route keeps LegalAcceptance inside summary aside and marks active step', () => {
  const src = read('apps/platform/app/routes/book.tsx');
  const asideStart = src.indexOf('<aside className="panel stack"');
  const asideEnd = src.indexOf('</aside>', asideStart);
  assert.ok(asideStart !== -1 && asideEnd !== -1, 'booking summary aside should exist');
  const asideHtml = src.slice(asideStart, asideEnd);
  assert.ok(
    asideHtml.includes('<LegalAcceptance purpose="booking" />'),
    'LegalAcceptance must be inside the booking summary aside',
  );
  assert.ok(
    asideHtml.includes('id="booking-submit-hint"'),
    'disabled submit hint should be inside the booking summary aside',
  );
  assert.ok(src.includes('aria-current='), 'step track should expose aria-current for the active step');
  assert.ok(src.includes('feedbackWrapRef'), 'booking route should focus/scroll feedback on validation error');
});

test('wordmark descriptor is standardized to PROPERTY SERVICES across apps and packages', () => {
  const hits: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', 'build', 'dist', '.git'].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|jsx|mjs|cjs|css|html)$/.test(entry.name)) {
        const text = fs.readFileSync(full, 'utf8');
        if (text.includes('PROPERTY OPERATIONS')) hits.push(path.relative(root, full));
      }
    }
  };
  walk(path.join(root, 'apps'));
  walk(path.join(root, 'packages'));
  assert.deepEqual(hits, [], `unexpected PROPERTY OPERATIONS wordmark in: ${hits.join(', ')}`);
});

test('home page assigns unique images across hero and service banners with differentiated about links', () => {
  const src = read('apps/marketing/app/routes/home.tsx');
  const heroImage = src.match(/<EditorialHero[\s\S]*?image="([^"]+)"/)?.[1];
  assert.ok(heroImage, 'hero image key should be present');
  const bannerImages = [...src.matchAll(/image:'([^']+)'/g)].map((m) => m[1]);
  assert.equal(bannerImages.length, 5, 'expected 5 service banners on Home');
  const allHomeImages = [heroImage, ...bannerImages];
  assert.equal(
    new Set(allHomeImages).size,
    allHomeImages.length,
    `duplicate home banner images found: ${allHomeImages.join(', ')}`,
  );
  assert.ok(src.includes('Learn how ProInspect works'));
  assert.ok(src.includes('Read about our connected approach'));
});

test('Feedback component renders human-readable labels for known field keys', () => {
  const src = read('packages/ui/components.tsx');
  assert.ok(src.includes('FIELD_LABELS'), 'FIELD_LABELS lookup expected in Feedback');
  assert.ok(src.includes('humanizeFieldKey'), 'humanizeFieldKey helper expected in Feedback');
});
