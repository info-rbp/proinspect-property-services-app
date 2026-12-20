# ProInspect UI/UX — Remaining Implementation Fixes

**Audited baseline:** `info-rbp/proinspect-property-services-app` on `main` @ `2b40b66b0193d560346ee3600bfebc925d39b64f` (pushed `2026-12-20T12:28:56Z`)  
**Supersedes:** `proinspect-ui-ux-implementation-prompt.md` (retaining all confirmed product decisions while scoping fixes strictly to what remains incomplete, partial, or newly misaligned).

---

## Confirmed Decisions

- **Wordmark descriptor:** Standardize on **PROPERTY SERVICES** across all public, prelaunch, auth, and authenticated workspace chrome.
- **Mobile header CTA (`≤640px`):** Keep **My ProInspect** visible beside the mobile menu trigger; place *Book Now* and *Contact Us* in the mobile menu quick-actions block.
- **Desktop & primary header menu (updated):** Align the centered deep-teal (`#102e35`) navigation bar to a clean **single-row, 7-item direct-link menu** with no dropdown toggles or chevrons:
  1. `Residential`
  2. `Commercial`
  3. `Co-Spaces`
  4. `Maintenance`
  5. `Construction`
  6. `Leasing`
  7. `Managed Solutions`
- **Brand & banner imagery:** Source photography from the Google Drive **Brand Images** folder (`https://drive.google.com/drive/folders/1n5TQInFBklSKPf-hRz64CNHgQl0tNf0k` — 69 files). Use high-resolution `2720×1530` (16:9) originals, exclude low-resolution files (e.g. `IMG_9931.PNG` at `413×275`), optimize large originals (e.g. `IMG_9989.PNG` at 7.35 MB) to responsive WebP (`600w` / `1200w`), match subject matter to each slot, and never add `"Illustration"` captions.

---

## Guardrails

- Work on a dedicated feature branch after reconciling `main` with `integration/master-application-consolidation` (PR #1). Do **not** push directly to `main`, alter live deployments, change pricing/commercial terms, modify database migrations, or modify `CF-Connecting-IP` / Turnstile security gates without separate approval.
- Keep existing editorial/enquiry-only disclosures on Commercial and Construction so navigation updates do not imply unapproved booking or pricing activation.
- Preserve existing authorization, relationship scoping, API contracts, booking validation, and WCAG 2.2 AA compliance.
- Verify with the single reconciled package manager check command (see §5) plus Playwright desktop/mobile screenshots and axe checks; report exact pass/fail results and any unrun checks.

---

## Current Audit Snapshot (`main` @ `2b40b66b`)

| Area | Status | Notes |
| --- | --- | --- |
| P0 #1 — Signup duplicate radio value (`signin.tsx`) | Done | One-off radio uses `ONB-RES-OWNER:one_off_inspection`, normalized to `ONB-RES-OWNER` + `?intent=one_off_inspection` (verify downstream `/start` consumption below). |
| P0 #2 — Calculator numeric inputs (`website-plans.tsx`) | Done | Uses raw string state + `onBlur` clamping in both calculators. |
| P0 #3 — Booking `<LegalAcceptance>` (`book.tsx`) | Done | Moved inside summary `<aside>` directly above the confirm button. |
| P1 #1 — Mobile CTA visibility (`≤640px`) | Done | **My ProInspect** stays visible; *Book Now* and *Contact Us* use `.pi-header-secondary` and hide `≤640px`. |
| P1 #2 — Header menu alignment (`site-chrome.tsx`) | **Partial** | CTA hierarchy is unified, but nav items/dropdowns do **not** match the 7-item single-row target bar. |
| P1 #3 — Booking flow UX (`book.tsx`) | Done | Step tracker uses `aria-current="step"` / `.step-done`, dynamic category count, date/slot reordered before details, `#booking-submit-hint`, `disabled={!interactive}`, error focus/scroll. |
| P1 #4 — Prelaunch (`prelaunch.tsx`, `prelaunch.css`) | **Partial** | `↓` arrow, field-level errors, and `#142c41` / `#086e71` base vars added; disabled button opacity, repeated CTA text, and duplicated token namespace remain. |
| P2 #1 — Global CSS cascade & consolidation | **Not done** | `apps/marketing/app/root.tsx` still imports **14** CSS files globally; `apps/platform/app/root.tsx` imports **15**. Overlapping `marketing-*.css`, `!important`, and `1100px`/`1023px` conflicts remain. |
| P2 #2 — Unify color & focus tokens | **Partial** | Base vars updated in `marketing-redesign.css` and `portal.css` sidebar, but stray `#147b79`, `#0e6a65`, `#0c9395`, `#bd6500`, `#26758b`, and `#d4e8e8` rules remain. |
| P2 #3 — Orphaned `components/home/*` & 12 JPGs | Done | Removed all 6 legacy components and 12 `.jpg` files. |
| P2 #4 — Favicon, `ErrorBoundary`, wordmark | **Partial** | Favicon added and `ErrorBoundary` wrapped in header/footer (missing `appOrigin`). 5 checked platform files updated to **PROPERTY SERVICES**; repo-wide grep still required. |
| P2 #5 — `Feedback` labels & `workspace.tsx` sidebar | **Partial** | `Feedback` humanizes keys, `key=` dropped from `<details>`, SVG chevron added; **43 `items.push` / 3 `items.splice` mutations** remain inline. |
| P3 #1–#2 — Base contrast tokens | **Partial** | Primary failing tokens darkened at source; leftover `#60736e`, `#5e7370`, `#526e68`, `#608079` and duplicate override rules remain. |
| P3 #3 — Disabled button contrast | Done (marketing/platform) | `styles.css` uses `#e3eaec` / `#4a5e6b`. `prelaunch.css` `.pl-submit:disabled` still uses `opacity: .65`. |
| P3 #4–#5 — Contextual `alt` text & `/about` labels | Done | `"Illustrative "` prefix removed; unique `alt` and `objectPosition` added; `/about` link labels differentiated. |
| Brand Images Drive import & Hero polish | **Not done / Partial** | Duplicate `residential.webp` eliminated by reusing existing `subscription-care` and `modular` assets (poor subject fit for RoomShare/Residential). Zero new Drive assets imported; Hero CTA still `#home-residential`. |

---

## Fix 1 (Priority 1) — Align Header Navigation to the 7-Item Single-Row Target

### Target visual & structural spec

- Deep-teal (`#102e35`) centered horizontal single-row nav bar containing **exactly 7 direct links**, evenly spaced (`clamp(1rem, 2.2vw, 2rem)`), clean `#f7f5f0` typography, subtle `#f0d2a3` bottom indicator on `aria-current`, **no dropdown toggles, no chevrons, no submenus in the top bar**.
- Top identity row stays consistent on desktop and mobile: brand wordmark (**PROPERTY SERVICES**) left; secondary links (*Book Now*, *Contact Us* with `.pi-header-secondary`, hidden `≤640px`) and prioritized **My ProInspect** gold button (`.button.mkt-header-book.pi-website-account`, always visible) right.
- Mobile (`≤1023px`): hamburger/menu drawer opens with `.pi-mobile-quick-actions` (*Book Now*, *Contact Us*) followed by the same 7 primary links.

### Exact route mapping & release-gate blockers to resolve

| Menu Label | Target Path | Current State on `main` @ `2b40b66b` | Required Action |
| --- | --- | --- | --- |
| `Residential` | `/residential` | Live (`service-overview.tsx`) | Keep. |
| `Commercial` | `/commercial` | `CommercialLanding` exists in `rebuild-landing.tsx` (editorial/enquiry only), **blocked in standalone mode** by `isLaunchArchivedPath` (`prefixes` includes `'/commercial'`) | Owner sign-off to remove `'/commercial'` from `isLaunchArchivedPath` (or allowlist via `WEBSITE_NEW_ROUTES`) while preserving enquiry-only disclosures and `noindex` if not publicly activated. |
| `Co-Spaces` | `/co-spaces` | `CoSpacesLanding` exists in `rebuild-landing.tsx` and `/co-spaces/co-working` exists, **currently redirected via `v2-alias.tsx` → `/co-living`** by `V2_LAUNCH_ALIASES` (`p.ref === '4' ? '/co-living' : ...`) | Decide and wire consistently: either route `/co-spaces` directly to `CoSpacesLanding` (linking cleanly to Co-Living, RoomShare, and Co-Working) or keep alias only if intentional. |
| `Maintenance` | `/maintenance` | Live (`service-overview.tsx`) | Keep. |
| `Construction` | `/construction` | `ProjectLanding` exists in `rebuild-landing.tsx` (editorial/enquiry only), **blocked in standalone mode** by `isLaunchArchivedPath` (`prefixes` includes `'/construction'`) | Owner sign-off to remove `'/construction'` from `isLaunchArchivedPath` (or allowlist) while keeping enquiry-only disclosures and `noindex` if applicable. |
| `Leasing` | `/leasing` | Live (`leasing-index.tsx`) | Keep. |
| `Managed Solutions` | `/managed-solutions` (or `/subscriptions`) | **No `/managed-solutions` route exists** in `apps/marketing/app/routes.ts` or `public-sitemap-v2.ts`. Closest existing route is `/subscriptions` (`website-subscriptions.tsx`, un-archived by `WEBSITE_NEW_ROUTES`). | Either point `Managed Solutions` directly to `/subscriptions`, or add a `/managed-solutions` landing/alias route to `/subscriptions` and update active-category matching. Confirm naming preference before release. |

### Code edits

1. **`packages/marketing/website-navigation.ts` & `packages/marketing/public-navigation.ts`:**
   - Replace the divergent `WEBSITE_PRIMARY` (8 items incl. `Co-Living`, `RoomShare`, `Subscriptions`, `Information`, `Contact Us`) and `PUBLIC_NAVIGATION` (11 items incl. `Modular`, `Tenants`, `Subscriptions`, `Information`, `Contact Us`) with one shared 7-item `PRIMARY_NAVIGATION` list matching the table above.
   - Map secondary/descendant paths cleanly inside `activePrimaryCategory(pathname)` so active underlines highlight the right top-level item:
     - `/co-living`, `/roomshare`, `/co-spaces/co-working`, `/student-living` → `Co-Spaces`
     - `/tenants`, `/properties-for-lease`, `/rental-application`, `/rental-package`, `/open-home` → `Leasing`
     - `/services`, `/residential-property-support`, `/service-finder`, `/who-we-help` → `Residential`
     - `/subscriptions`, `/subscription-terms`, `/residential/subscriptions`, `/residential/subscription-offers` → `Managed Solutions`
   - Move `Information` links (*About*, *Help Centre*, *Resources*, *Example Reports*, *Legal/Policies*, *Tenants*, *Contact Us*) cleanly to the footer columns if not already present so discoverability is preserved without bloating the header.
   - Remove dead `WEBSITE_SECONDARY` / unused dropdown exports (or relocate strictly to contextual subpage navigation components).
2. **`apps/marketing/app/components/site-chrome.tsx`:**
   - Always render the single unified 7-item `PRIMARY_NAVIGATION` in both standalone (`appOrigin` set) and shared (`appOrigin` empty) modes.
   - Remove top-bar `.pi-nav-toggle` chevron buttons and `.pi-nav-submenu` popovers from the desktop header bar; render direct `<Link>` elements matching the target screenshot.
   - Remove unused `open` dropdown state and related outside-click/ArrowDown handlers if no longer needed (retain Escape/outside-click handling for the mobile `<details>` menu).
   - Keep `My ProInspect` visible across desktop and mobile (`≤640px`), with `Book Now` and `Contact Us` carrying `.pi-header-secondary` and appearing in `.pi-mobile-quick-actions`.
3. **`apps/marketing/app/root.tsx`:**
   - In `ErrorBoundary`, pass `appOrigin` (or confirm identical header rendering with unified nav) so error pages never shift header layouts.
4. **`packages/ui/marketing-rebuild-nav.css` & `packages/ui/marketing-redesign.css`:**
   - Center `.mkt-site-links` on `#102e35` with `gap: clamp(1rem, 2.2vw, 2rem)`, single breakpoint (`1023px` / `1024px`), and remove `display: flex !important` / `display: none !important` rules.
   - Remove the competing `1100px` header media queries from `packages/ui/marketing-redesign.css` (`L170`, `L443`).

---

## Fix 2 (Priority 2) — Route-Scope CSS, Remove Overrides & Finish Token Unification

1. **Scope global CSS imports (`apps/marketing/app/root.tsx`, `apps/platform/app/root.tsx`):**
   - Stop importing all **14** stylesheets in marketing `root.tsx` and all **15** stylesheets in platform `root.tsx`.
   - Move `leasing.css`, `rental-application.css`, `rental-print.css`, and `open-home.css` into their matching route modules via React Router `links`.
   - Keep marketing stylesheets out of authenticated platform routes (`workspace.tsx` and children).
2. **Consolidate overlapping `marketing-*.css` layers:**
   - Merge the overlapping marketing sheets (`marketing-nav.css`, `marketing-redesign.css`, `marketing-home-focus.css`, `marketing-public-refresh.css`, `marketing-editorial-20261121.css`, `marketing-rebuild-nav.css`, `marketing-rebuild-home.css`, `marketing-service-pages.css`, `marketing-website-plans.css`) into layered stylesheets (`tokens`, `base`, `components`, `marketing`), eliminating duplicate rules and `!important` overrides.
   - Remove duplicate `.app-shell` grid definition in `packages/ui/styles.css` (`L627: 250px` overridden by `L681: 224px`).
3. **Unify remaining stray colors & focus rings (all verified on `main` @ `2b40b66b`):**
   - `packages/ui/marketing-rebuild-nav.css`: `L120` `#0e6a65` → `#086e71`, `L139` `#147b79` → `#086e71`, `L142` `#0e6a65` → `#086e71`.
   - `packages/ui/marketing-redesign.css`: fix base colors at source (`L23` `#60736e`, `L38` `#5e7370`, `L114` `#526e68` + drop `!important`, `L284` `#147b79` → `#086e71`, `L341` `#608079`, `L493` `#0e6a65` → `#086e71`) and remove the redundant bottom patch overrides (`L369`, `L373`, `L378`).
   - `packages/ui/styles.css`: `L55` and `L1372` `#0c9395` → `#086e71`.
   - `packages/ui/portal.css`: `L48` `#bd6500` → `#086e71`, `L131` `#26758b` → `#086e71`, `L85` & `L196` `#d4e8e8` → `#f0d2a3` (dark sidebar/menu focus token).
   - `apps/platform/app/routes/prelaunch.css`: `L103` `.pl-submit:disabled { opacity: .65; cursor: wait }` → neutral disabled surface (`background: #e3eaec; color: #4a5e6b; border-color: #c5d1d6; opacity: 1;`). Reuse shared CSS custom properties (`--navy`, `--teal`, `--stone`) instead of duplicating hex tokens inside `.pl-site`.

---

## Fix 3 (Priority 3) — Remaining Route, Component & Copy Polish

1. **`apps/platform/app/routes/workspace.tsx`:**
   - Extract the inline imperative sidebar builder (**43 `items.push(...)` and 3 `items.splice(...)` calls**) into a pure declarative helper function (`buildSidebarItems(role, capabilities, ...)`), with unit tests covering role/capability visibility.
   - Verify `<details className="side-nav-more" open={moreActive || undefined}>` behavior when a user manually collapses/expands it while on an active secondary route (switch to local state initialized from `moreActive` and synced only when `pathname` enters a secondary route, if manual collapse is blocked or resets).
2. **`apps/platform/app/routes/prelaunch.tsx`:**
   - Vary the repeated `Register Your Interest` anchor copy across bands (e.g., *"Register for Residential"*, *"Register for Co-Living"*, *"Register for launch updates"*), retaining the `↓` glyph for same-page `#register` jumps.
3. **`apps/platform/app/routes/signin.tsx` + `/start` onboarding:**
   - Confirm `/start` consumes and persists `?intent=one_off_inspection` so the one-off inspection selection influences onboarding rather than dropping after redirect; set `defaultChecked` cleanly when returning with that intent parameter.
4. **`apps/marketing/app/routes/rebuild-landing.tsx`:**
   - Replace diagonal `↗` glyphs on internal same-site links (e.g., `Discuss your requirements`, `View residential subscriptions`, `How ProInspect works`, `The client experience`) with `→` so `↗` is reserved strictly for external/new-tab links.

---

## Fix 4 (Priority 4) — Brand Images Drive Import & Homepage Hero Polish

1. **Import authentic high-res assets from Drive folder `1n5TQInFBklSKPf-hRz64CNHgQl0tNf0k`:**
   - Replace the temporary asset reassignment in `apps/marketing/app/routes/home.tsx` (currently Residential banner uses `subscription-care` and RoomShare uses `modular`, which mismatch their subjects).
   - Select distinct `2720×1530` (16:9) originals (excluding low-res files such as `IMG_9931.PNG` at `413×275`), optimize large files (e.g. `IMG_9989.PNG` at 7.35 MB) into responsive `600w` / `1200w` WebP variants under `apps/marketing/app/components/images/`, and map unique photos across Hero, Residential, Co-Living, RoomShare, Maintenance, and Leasing.
   - Keep `objectPosition` tuning per slot and unique, descriptive `alt` text (zero `"Illustrative "` prefixes or `"Illustration"` captions).
2. **Homepage Hero CTA hierarchy (`apps/marketing/app/routes/home.tsx`):**
   - Replace the in-page scroll anchor primary CTA (`#home-residential` *"Explore Our Services"*) with a clearer conversion CTA (e.g., *"Find a Service"* → `/residential/services` or *"Book an Inspection"* → `/signin` / `/book`, keeping *"Explore Our Services"* → `#home-residential` as secondary).

---

## Fix 5 (Priority 5) — Repo Hygiene, Security Audit & Docs Sync

1. **Remove unintended public artifact:**
   - Delete `public/assets/aistudio/proinspect-ui-ux-implementation-prompt_14b49345.md` added in `2b40b66b` so an internal implementation prompt is not publicly served from `/assets/aistudio/...`.
2. **Audit unrelated Google Drive workspace added in `2b40b66b`:**
   - `apps/platform/app/lib/google-drive-auth.ts` requests **13 broad Google OAuth scopes**, including full read/write `drive`, `drive.scripts`, `drive.install`, `drive.activity`, `drive.meet.readonly`, and `drive.photos.readonly`. Confirm whether this feature belongs in this repository; if retained, narrow immediately to least-privilege scopes (`drive.file` or `drive.readonly`).
   - Verify `firebase-applet-config.json` (committed in `2b40b66b`) contains only public Firebase web-client identifiers (no service account/admin credentials or private secrets), and confirm `scripts/secret-scan.mjs` changes do not weaken secret scanning.
3. **Reconcile branch & package-manager drift:**
   - Commit `3ce4604f` migrated `pnpm` → `npm`/`npx`, commit `2b40b66b` added `bun.lock`, and `integration/master-application-consolidation` (PR #1) remains on `pnpm 10.17.1`. Standardize on **one** package manager and **one** lockfile and reconcile `main` with PR #1 before further feature merges.
4. **Repo-wide wordmark grep:**
   - Run `rg "PROPERTY OPERATIONS"` across the entire repo and replace any remaining UI occurrences with **PROPERTY SERVICES**.
5. **Update `docs/PUBLIC_WEBSITE_DESIGN_GUIDE.md`:**
   - Update version/baseline metadata (currently `29 November 2026` / `bfcf1969`), Section 1 Home image mappings once Drive assets are imported, and Section 2's navigation table from the 10-item layout to the unified 7-item single-row header.

---

## Acceptance Criteria

- [ ] Desktop header renders a centered deep-teal (`#102e35`) single-row bar with **exactly 7 direct links** (`Residential`, `Commercial`, `Co-Spaces`, `Maintenance`, `Construction`, `Leasing`, `Managed Solutions`) and **no dropdown toggles/chevrons** in both standalone and shared modes (and inside `ErrorBoundary`).
- [ ] All 7 header links resolve to valid non-404 destinations with clear editorial/enquiry-only disclosures where services remain unactivated, and owner sign-off recorded for any standalone archive-gate updates.
- [ ] **My ProInspect** remains visible beside the menu trigger at `≤640px`, with *Book Now* and *Contact Us* inside `.pi-mobile-quick-actions`.
- [ ] Marketing CSS is no longer loaded on authenticated platform routes; route-only sheets (`leasing`, `rental-application`, `rental-print`, `open-home`) are route-scoped; conflicting `1100px` rules and `!important` header overrides are gone.
- [ ] Stray color/focus hexes (`#147b79`, `#0e6a65`, `#0c9395`, `#bd6500`, `#26758b`, `#d4e8e8`) and `.pl-submit:disabled` opacity are replaced with unified WCAG 2.2 AA tokens.
- [ ] `workspace.tsx` sidebar uses a declarative helper function with unit test coverage.
- [ ] High-resolution WebP assets from **Brand Images** (`1n5TQInFBklSKPf-hRz64CNHgQl0tNf0k`) replace the mismatched `subscription-care`/`modular` Home banners, with zero `"Illustration"` captions.
- [ ] `public/assets/aistudio/proinspect-ui-ux-implementation-prompt_14b49345.md` removed; `google-drive-auth.ts` scopes, `firebase-applet-config.json`, `scripts/secret-scan.mjs`, and package manager lockfiles reviewed/reconciled.
- [ ] `rg "PROPERTY OPERATIONS"` returns zero UI matches across the repository.
- [ ] Zero horizontal overflow at `320px`, `390px`, `768px`, `1024px`, `1100px`, and `1440px`; automated check suite passes; Playwright screenshots captured for Header/Home, Commercial/Co-Spaces/Construction/Managed Solutions, Prelaunch, Sign Up, Booking, and Workspace.
- [ ] `docs/PUBLIC_WEBSITE_DESIGN_GUIDE.md` matches the shipped 7-item navigation and final Drive image mappings.
