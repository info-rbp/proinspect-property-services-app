import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PUBLIC_NAVIGATION, activePublicCategory } from '../packages/marketing/public-navigation.ts';
import { residentialPublicResponse } from '../packages/domain/residential-policy.ts';
import { isMarketingStylePath, shouldIndexPublicPage } from '../apps/platform/app/lib/public-routes.ts';

const origin = 'https://proinspect-rebuild.delicate-dream-e4c9.workers.dev';
test('all eight top-level menu destinations match the unified order and resolve in both apps', () => {
  assert.deepEqual(PUBLIC_NAVIGATION.map(x=>[x.label,x.href]), [
    ['Residential','/residential'],['Commercial','/commercial'],['Co-Spaces','/co-spaces'],
    ['Maintenance','/maintenance'],['Construction','/construction'],['Leasing','/leasing'],
    ['Managed Solutions','/subscriptions'],['Contact Us','/contact'],
  ]);
  for (const item of PUBLIC_NAVIGATION) {
    assert.ok(isMarketingStylePath(item.href), item.href);
    assert.equal(shouldIndexPublicPage(item.href,origin,'staging'),false);
    for (const file of ['apps/platform/app/routes.ts','apps/marketing/app/routes.ts'])
      assert.ok(readFileSync(file,'utf8').includes("route('"+item.href.slice(1)+"',"), item.href+' '+file);
  }
  for (const file of ['apps/platform/app/routes.ts','apps/marketing/app/routes.ts']) {
    assert.ok(readFileSync(file,'utf8').includes("route('managed-solutions',"), 'managed-solutions '+file);
    assert.ok(readFileSync(file,'utf8').includes("rebuild-landing.tsx', { id: 'marketing-landing-co-spaces' }"), 'co-spaces '+file);
  }
});
test('commercial and construction editorial pages are read-only and do not reactivate retired workflows', () => {
  for (const path of ['/commercial','/commercial.data','/commercial/','/construction','/construction.data','/construction/'])
    assert.equal(residentialPublicResponse(new Request(origin+path)),null);
  for (const path of ['/commercial/new','/commercial-applications','/properties-for-lease/commercial','/strata','/construction/new','/construction-services','/sectors/construction'])
    assert.equal(residentialPublicResponse(new Request(origin+path))?.status,410);
  for (const host of ['https://proinspect.systems',origin,'http://127.0.0.1:5173']) {
    for (const path of ['/commercial','/commercial.data','/construction','/construction.data']) {
      assert.equal(residentialPublicResponse(new Request(host+path)),null);
      assert.equal(residentialPublicResponse(new Request(host+path,{method:'HEAD'})),null);
      assert.equal(residentialPublicResponse(new Request(host+path,{method:'POST'}))?.status,410);
    }
    for(const path of ['/commercial/new','/commercial-applications','/properties-for-lease/commercial','/strata','/construction/new','/construction-services','/sectors/construction'])
      assert.equal(residentialPublicResponse(new Request(host+path))?.status,410);
  }
});
test('new editorial landings remain excluded from indexing until reviewed', () => {
  for (const path of ['/commercial','/co-spaces','/modular','/construction','/subscriptions','/information'])
    assert.equal(shouldIndexPublicPage(path,'https://proinspect.systems','production'),false);
});

test('footer retains company details and links to all primary, supporting and legal destinations', () => {
  const chrome=readFileSync('apps/marketing/app/components/site-chrome.tsx','utf8').split('export function MarketingFooter')[1];
  assert.ok(chrome);
  const footerLinks=Array.from(chrome.matchAll(/<Link\b[^>]*\bto="([^"]+)"[^>]*>/g),match=>match[1]);
  assert.deepEqual(footerLinks,[
    '/','/residential','/commercial','/co-spaces','/co-living','/roomshare','/maintenance','/construction',
    '/leasing','/subscriptions','/tenants','/resources','/example-reports','/privacy','/terms',
    '/subscription-terms','/help-centre','/about','/contact',
  ]);
  assert.match(chrome,/aria-label="Footer navigation"/);
  assert.match(chrome,/ABN 52 703 550 609/);
  assert.match(chrome,/ACN 703 550 609/);
  for(const path of ['/privacy','/website-terms','/platform-terms','/terms','/booking-policy','/service-scopes','/subscription-terms'])
    assert.equal(isMarketingStylePath(path),true,path+' remains a public route');
});

test('Co-Working is public editorial content, not a booking or indexed release', () => {
  const path='/co-spaces/co-working';
  assert.equal(isMarketingStylePath(path),true);
  assert.equal(shouldIndexPublicPage(path,'https://proinspect.systems','production'),false);
  for(const file of ['apps/platform/app/routes.ts','apps/marketing/app/routes.ts'])
    assert.ok(readFileSync(file,'utf8').includes("route('co-spaces/co-working',"));
  const home=readFileSync('apps/marketing/app/routes/home.tsx','utf8');
  assert.doesNotMatch(home,/RebuildSubscriptionTiles/);
  assert.match(readFileSync('apps/marketing/app/routes/rebuild-landing.tsx','utf8'),/<RebuildSubscriptionTiles\/>/);
  assert.doesNotMatch(home,/PlanComparison|EditorialSteps|Have something specific in mind\?/);
});

test('homepage retains its title and groups ordered service cards with direct starting points',()=>{
  const home=readFileSync('apps/marketing/app/routes/home.tsx','utf8');
  assert.deepEqual(Array.from(home.matchAll(/id:'(home-[^']+)'/g),match=>match[1]),
    ['home-residential','home-co-living','home-commercial','home-maintenance','home-leasing']);
  for(const id of ['home-introduction','home-services'])assert.ok(home.includes(`id="${id}"`),id);
  assert.match(home,/aria-label="Common starting points"/);
  assert.match(home,/serviceBanners\.map/);
  assert.match(home,/HomeServiceBanner/);
  assert.match(home,/<HomeSubscriptionTiles/);
  const tiles=readFileSync('apps/marketing/app/components/home-subscription-tiles.tsx','utf8');
  assert.match(tiles,/id="home-subscriptions"/);
  assert.match(tiles,/to="\/subscriptions"/);
  assert.match(home,/Property Solutions/);
  assert.ok(home.includes('eyebrow="ProInspect Property Services"'));
  assert.ok(home.includes("primary={{ label: 'Browse residential services', to: '/residential/services' }}"));
  assert.ok(home.includes("secondary={{ label: 'Explore Our Services', to: '#home-services' }}"));
  assert.match(home,/name="innovation"/);
  assert.match(home,/image:'residential-interior'/);
  assert.match(home,/\{id:'home-commercial'.*?Planned support.*?href:'\/commercial'/);
  const css=readFileSync('packages/ui/marketing-website-plans.css','utf8');
  assert.match(css,/pi-website-banner/);
});
test('active public categories match exact, nested and legacy routes without false prefix matches', () => {
  for(const [path,category] of [
    ['/co-living','/co-spaces'],['/co-living/property-setup','/co-spaces'],
    ['/roomshare','/co-spaces'],['/roomshare/pricing','/co-spaces'],
    ['/co-spaces/co-working','/co-spaces'],['/residential/services/property-inspections','/residential'],
    ['/who-we-help/landlords','/residential'],['/service-finder','/residential'],
    ['/residential/subscriptions','/subscriptions'],['/managed-solutions','/subscriptions'],
    ['/subscriptions/compare','/subscriptions'],['/properties-for-lease/residential/example','/leasing'],
    ['/tenants','/leasing'],['/open-home/check-in','/leasing'],
    ['/construction/','/construction'],
  ]) assert.equal(activePublicCategory(path),category,path);
  for(const path of ['/','/client','/co-spaces-other','/commercialised']) assert.equal(activePublicCategory(path),undefined,path);
});
