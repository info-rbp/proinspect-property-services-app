/**
 * S2-001 source-derived inventory, not a test-result or proof-of-coverage report.
 * No app boot, customer records, secret values, external API, or database access.
 * Run: node scripts/qa/s2-001-inventory.mjs --write|--check
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const snapshotPath = 'docs/qa/S2-001_SOURCE_INVENTORY.json';
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const uniqueSorted = items => [...new Set(items)].sort();
const cleanPath = value => '/' + String(value).replace(/^\/+/, '');

function collectRouteFiles() {
  const rows = [];
  for (const app of ['platform', 'marketing']) {
    const source = 'apps/' + app + '/app/routes.ts';
    let workspace = false;
    for (const line of read(source).split('\n')) {
      if (workspace && /^\s{2}\]\),/.test(line)) workspace = false;
      const index = line.match(/\bindex\(\s*'([^']+)'/);
      if (index) rows.push({ app, path: workspace ? '/w/:kind/:scopeId' : '/', module: index[1], source, origin: 'explicit-index' });
      for (const match of line.matchAll(/\broute\(\s*'([^']+)'\s*,\s*'([^']+)'/g)) {
        const nested = workspace && match[1] !== 'w/:kind/:scopeId';
        rows.push({ app, path: cleanPath((nested ? 'w/:kind/:scopeId/' : '') + match[1]), module: match[2], source, origin: 'explicit-route' });
        if (app === 'platform' && match[1] === 'w/:kind/:scopeId') workspace = true;
      }
    }
  }
  return rows;
}
function stringArray(source, marker) {
  const i = source.indexOf(marker);
  if (i < 0) throw Error('Missing inventory source: ' + marker);
  const a = source.indexOf('[', i + marker.length);
  const b = source.indexOf(']', a);
  if (a < 0 || b < 0) throw Error('Missing array boundary: ' + marker);
  return [...source.slice(a + 1, b).matchAll(/'([^']+)'/g)].map(m => m[1]);
}
function collectGeneratedRoutes() {
  const v2 = read('packages/marketing/public-sitemap-v2.ts');
  const marker = 'export const V2_PAGES: readonly V2Page[] = ';
  const startAt = v2.indexOf(marker);
  if (startAt < 0) throw Error('Missing V2 sitemap');
  const start = v2.indexOf('[', startAt + marker.length);
  const end = v2.indexOf('\n];', start);
  if (start < 0 || end < 0) throw Error('Unexpected V2 sitemap structure');
  const pages = JSON.parse(v2.slice(start, end + 2));
  const modular = read('packages/marketing/modular-release.ts');
  const modularRefs = new Set(stringArray(modular, 'export const MODULAR_PUBLIC_REFS ='));
  const deferred = stringArray(v2, 'const DEFERRED_REFS =');
  const launched = pages.filter(p => !deferred.some(ref => p.ref === ref || p.ref.startsWith(ref + '.')));
  const coLivingPath = value => value.replace(/^\/co-spaces\/co-living\//, '/co-living/').replace(/co-spaces?/g, 'co-living').replace('what-are-co-living', 'what-is-co-living');
  const launchPage = p => {
    const href = ['2.11.1', '2.11.2'].includes(p.ref) ? '/residential/subscriptions' : p.ref === '4' ? '/co-living' : p.ref === '5.4' ? '/maintenance/residential-refurbishments' : coLivingPath(p.href);
    return { ...p, href, path: p.mode === 'review' ? href : p.ref === '4' ? '/co-living' : p.path };
  };
  const rows = [];
  for (const p of pages.filter(p => p.mode === 'review' && modularRefs.has(p.ref)))
    rows.push({ app: 'platform', path: p.path, module: '../../marketing/app/routes/v2-page.tsx', source: 'packages/marketing/modular-release.ts', origin: 'generated-modular', ref: p.ref });
  const enquiryAlias = modular.match(/MODULAR_ENQUIRY_ALIAS\s*=\s*'([^']+)'/);
  if (!enquiryAlias) throw Error('Missing modular enquiry alias');
  rows.push({ app: 'platform', path: enquiryAlias[1], module: '../../marketing/app/routes/v2-alias.tsx', source: 'packages/marketing/modular-release.ts', origin: 'generated-modular-alias' });
  const handoffs = read('apps/marketing/app/routes.ts').match(/\.\.\.\[([^\]]+)\]\.map\(\(path,i\)=>route\(path,'routes\/platform-handoff.tsx'/);
  if (!handoffs) throw Error('Missing marketing handoff registry');
  for (const [, value] of handoffs[1].matchAll(/'([^']+)'/g))
    rows.push({ app: 'marketing', path: cleanPath(value), module: 'routes/platform-handoff.tsx', source: 'apps/marketing/app/routes.ts', origin: 'generated-handoff' });
  for (const p of launched.filter(p => p.mode === 'review')) {
    const current = launchPage(p);
    rows.push({ app: 'marketing', path: current.path, module: 'routes/v2-page.tsx', source: 'packages/marketing/public-sitemap-v2.ts', origin: 'generated-v2-review', ref: p.ref });
  }
  for (const p of launched) {
    const current = launchPage(p);
    const target = current.mode === 'review' ? current.path : current.href;
    if (p.path !== target && p.path !== '/' && p.path !== '/co-spaces')
      rows.push({ app: 'marketing', path: p.path, module: 'routes/v2-alias.tsx', source: 'packages/marketing/public-sitemap-v2.ts', origin: 'generated-v2-alias', ref: p.ref });
  }
  return rows;
}
function family(url, app) {
  if (app === 'marketing') return 'marketing-site';
  if (url.startsWith('/w/:kind/:scopeId')) return 'authorised-workspace';
  if (/^\/(signin|signup|auth\/|signout|start|client|onboarding|organisation|workspaces|invitations)/.test(url)) return 'identity-and-onboarding';
  if (/^\/(rental-|commercial-application|properties-for-lease|open-home\/)/.test(url)) return 'rental-and-leasing';
  if (/^\/(book|guest\/)/.test(url)) return 'booking-and-guest';
  return 'platform-public';
}
function apiSources() {
  const names = [
    'apps/platform/worker/api.ts',
    'apps/platform/worker/features/router.server.ts',
    'apps/platform/worker/features/report-router.server.ts',
    'apps/platform/node/google/application.mjs',
  ];
  const rows = [];
  const add = (source, pattern, kind, method) => rows.push({ source, pattern, kind, method: method || 'inspect-handler' });
  for (const source of names) {
    const text = read(source);
    for (const line of text.split('\n')) {
      for (const m of line.matchAll(/\bpath\s*===?\s*['"](\/api\/[^'"]+)['"]/g)) {
        const methods = [...line.matchAll(/\bmethod\s*===?\s*['"](GET|POST|PUT|PATCH|DELETE)['"]/g)].map(x => x[1]);
        for (const method of (methods.length ? uniqueSorted(methods) : ['inspect-handler'])) add(source, m[1], 'exact', method);
      }
      for (const m of line.matchAll(/\bpath\.startsWith\(\s*['"](\/api\/[^'"]+)['"]/g))
        add(source, m[1] + '*', 'prefix', 'inspect-handler');
      if (source.includes('features/router.server.ts')) {
        for (const m of line.matchAll(/\btail\s*===?\s*'([^']+)'/g))
          add(source, '/api/w/:kind/:scopeId/' + m[1], 'workspace-tail', 'inspect-handler');
        for (const m of line.matchAll(/\barea\s*===?\s*'([^']+)'/g))
          add(source, '/api/w/:kind/:scopeId/' + m[1] + '/*', 'workspace-family', 'inspect-handler');
      }
      if (source.includes('/google/application.mjs')) {
        for (const m of line.matchAll(/['"](\/internal\/(?:jobs|adapters)\/[a-z-]+)['"]/g))
          add(source, m[1], 'google-internal', 'inspect-handler');
      }
    }
    if (source.endsWith('api.ts')) {
      const re = /\bpath\.match\(\s*\//g;
      for (const hit of text.matchAll(re)) {
        const start = hit.index + hit[0].length;
        let i = start, escaped = false;
        for (; i < text.length; i++) {
          const c = text[i];
          if (c === '/' && !escaped) break;
          if (c === '\\' && !escaped) escaped = true;
          else escaped = false;
        }
        const pattern = text.slice(start, i);
        if (pattern.startsWith('^\\/api\\/')) add(source, 'regex:/' + pattern + '/', 'regex', 'inspect-handler');
      }
    }
  }
  // Workspace APIs are handled through a separate relative tail dispatcher.
  add('apps/platform/worker/api.ts', '/api/w/:kind/:scopeId/*', 'workspace-dispatch', 'inspect-handler');
  add('apps/platform/worker/features/report-router.server.ts', '/api/w/:kind/:scopeId/reports/*', 'workspace-delegated', 'inspect-handler');
  const dedup = new Map();
  for (const item of rows) dedup.set(JSON.stringify(item), item);
  return [...dedup.values()].sort((a, b) => (a.source + a.pattern + a.method).localeCompare(b.source + b.pattern + b.method));
}
function testFiles() {
  const rows = [];
  function walk(folder) {
    for (const entry of fs.readdirSync(path.join(root, folder), { withFileTypes: true })) {
      const name = folder + '/' + entry.name;
      if (entry.isDirectory()) {
        if (entry.name !== 'fixtures') walk(name);
      } else if (/\.(?:ts|mjs|py)$/.test(name)) {
        let suite = 'support-or-standalone';
        if (name.startsWith('tests/browser/')) suite = 'playwright-platform';
        else if (name.startsWith('tests/marketing-v2-browser/')) suite = 'playwright-marketing';
        else if (name.startsWith('tests/migration/')) suite = 'postgres-and-node-migration';
        else if (name.startsWith('tests/runtime/')) suite = 'runtime-integration';
        else if (name.endsWith('.test.py')) suite = 'python-schema';
        else if (name.endsWith('.test.ts') || name.endsWith('.test.mjs')) suite = 'node-unit';
        rows.push({ path: name, suite, status: 'source-exists; execution-not-established' });
      }
    }
  }
  walk('tests');
  return rows.sort((a, b) => a.path.localeCompare(b.path));
}
export function inventory() {
  const routes = [...collectRouteFiles(), ...collectGeneratedRoutes()]
    .map(row => ({ ...row, family: family(row.path, row.app) }))
    .sort((a, b) => (a.app + a.path + a.origin + a.module).localeCompare(b.app + b.path + b.origin + b.module));
  const api = apiSources(), tests = testFiles();
  const duplicateRoutes = [];
  const seen = new Set();
  for (const r of routes) {
    const key = r.app + ':' + r.path;
    if (seen.has(key)) duplicateRoutes.push(key);
    seen.add(key);
  }
  return {
    schema: 'proinspect-s2-001-source-inventory-v1',
    inventoryOnly: true,
    testExecutionClaims: 'none',
    notes: [
      'Routes derive from platform/marketing registries including generated V2 and modular routes.',
      'API catalogue contains literal dispatches, regex families and dynamic workspace tails; methods marked inspect-handler require explicit method and security review.',
      'Tests are source files, not evidence of passing results or complete route coverage.',
      'The React Router catch-all :page and dynamic API handlers may represent multiple concrete requests.',
      'The imported specialist applications are outside the authoritative application runtime; their coverage belongs to Stage 4.',
    ],
    summary: {
      platformRoutes: routes.filter(r => r.app === 'platform').length,
      marketingRoutes: routes.filter(r => r.app === 'marketing').length,
      apiPatterns: api.length,
      testFiles: tests.length,
      testFileSuites: Object.fromEntries(uniqueSorted(tests.map(t => t.suite)).map(s => [s, tests.filter(t => t.suite === s).length])),
      duplicatePaths: uniqueSorted(duplicateRoutes),
    },
    routes,
    api,
    tests,
  };
}
export const json = () => JSON.stringify(inventory(), null, 2) + '\n';
const mode = process.argv[2];
if (mode === '--write') {
  fs.mkdirSync(path.dirname(path.join(root, snapshotPath)), { recursive: true });
  fs.writeFileSync(path.join(root, snapshotPath), json());
  console.log('Updated ' + snapshotPath);
} else if (mode === '--check') {
  if (read(snapshotPath) !== json()) {
    console.error('S2-001 inventory drift. Run node scripts/qa/s2-001-inventory.mjs --write and review the diff.');
    process.exitCode = 1;
  } else console.log('S2-001 catalogue matches the current source registries and test files.');
} else if (mode) {
  console.error('Use --write or --check.');
  process.exitCode = 2;
} else {
  console.log(JSON.stringify(inventory().summary, null, 2));
}
