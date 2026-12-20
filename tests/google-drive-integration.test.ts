import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  buildDriveQuery,
  extractDriveFolderId,
  formatBytes,
  friendlyMimeType,
  isDriveFolder,
  PROINSPECT_BRAND_IMAGES_FOLDER_ID,
} from '../apps/platform/app/lib/google-drive-api.ts';

const EXPECTED_DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
];

test('Google Drive auth requests all confirmed scopes and stores tokens in memory only', () => {
  const src = fs.readFileSync('apps/platform/app/lib/google-drive-auth.ts', 'utf8');
  for (const scope of EXPECTED_DRIVE_SCOPES) {
    assert.ok(src.includes(`'${scope}'`), `missing scope: ${scope}`);
  }
  assert.doesNotMatch(src, /localStorage|sessionStorage/, 'OAuth access tokens must not use Web Storage');
  assert.match(src, /getApps\(\)\.length > 0 \? getApp\(\) : initializeApp/, 'must avoid duplicate Firebase initialization');
  assert.match(src, /onAuthStateChanged/, 'must clear cached token on auth state change');
});

test('Google Drive folder ID extraction handles URLs, query links and raw IDs', () => {
  assert.equal(
    extractDriveFolderId('https://drive.google.com/drive/folders/1n5TQInFBklSKPf-hRz64CNHgQl0tNf0k?usp=sharing'),
    PROINSPECT_BRAND_IMAGES_FOLDER_ID,
  );
  assert.equal(
    extractDriveFolderId('https://drive.google.com/open?id=1n5TQInFBklSKPf-hRz64CNHgQl0tNf0k'),
    PROINSPECT_BRAND_IMAGES_FOLDER_ID,
  );
  assert.equal(extractDriveFolderId(PROINSPECT_BRAND_IMAGES_FOLDER_ID), PROINSPECT_BRAND_IMAGES_FOLDER_ID);
  assert.equal(extractDriveFolderId('not a folder'), null);
});

test('Google Drive query builder and formatting helpers handle edge cases cleanly', () => {
  assert.equal(buildDriveQuery({ section: 'my-drive', folderId: null, search: '' }), "trashed = false and 'root' in parents");
  assert.equal(buildDriveQuery({ section: 'trash', folderId: null, search: "O'Brien" }), "trashed = true and name contains 'O\\'Brien'");
  assert.equal(
    buildDriveQuery({ section: 'brand-images', folderId: PROINSPECT_BRAND_IMAGES_FOLDER_ID, search: 'hero' }),
    `trashed = false and '${PROINSPECT_BRAND_IMAGES_FOLDER_ID}' in parents and name contains 'hero'`,
  );
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1536), '1.50 KB');
  assert.equal(formatBytes(12 * 1024 * 1024), '12.0 MB');
  assert.equal(formatBytes(undefined), '—');
  assert.equal(isDriveFolder({ mimeType: 'application/vnd.google-apps.folder' }), true);
  assert.equal(friendlyMimeType('image/webp'), 'WEBP Image');
});

test('Google Drive workspace uses official Sign in with Google button and confirmation dialogs', () => {
  const ui = fs.readFileSync('apps/platform/app/components/GoogleDriveWorkspace.tsx', 'utf8');
  assert.match(ui, /gsi-material-button/, 'official-style Google sign-in button expected');
  assert.match(ui, /Sign in with Google/, 'Sign in with Google label expected');
  assert.match(ui, /role="alertdialog"/, 'custom confirmation alertdialog expected for destructive/mutating operations');
  assert.doesNotMatch(ui, /window\.confirm|window\.alert/, 'avoid native confirm/alert popups in iframe');
});

test('Google Drive route is registered before the :page catch-all and styled as marketing chrome without indexing', () => {
  const routes = fs.readFileSync('apps/platform/app/routes.ts', 'utf8');
  const driveIdx = routes.indexOf("route('google-drive', 'routes/google-drive.tsx')");
  const catchAllIdx = routes.indexOf("route(':page',");
  assert.ok(driveIdx !== -1 && driveIdx < catchAllIdx, 'google-drive route must appear before :page catch-all');
  const publicRoutes = fs.readFileSync('apps/platform/app/lib/public-routes.ts', 'utf8');
  assert.ok(publicRoutes.includes("if (pathname === '/google-drive') return true;"));
});
