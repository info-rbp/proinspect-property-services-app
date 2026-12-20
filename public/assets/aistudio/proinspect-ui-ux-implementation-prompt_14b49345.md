# ProInspect UI/UX Implementation Prompt

Implement the prioritized UI/UX, accessibility, CSS, and banner improvements below in `info-rbp/proinspect-property-services-app`.

## Confirmed Decisions

- **Wordmark descriptor:** Standardize on **PROPERTY SERVICES** across all public, prelaunch, auth, and authenticated workspace chrome (replacing all instances of **PROPERTY OPERATIONS**).
- **Mobile header CTA (`≤640px`):** Keep **My ProInspect** visibly accessible next to the mobile menu toggle; keep *Book Now* in the mobile menu quick-actions block.
- **Brand & banner imagery:** Source imagery from the Google Drive **Brand Images** folder (`https://drive.google.com/drive/folders/1n5TQInFBklSKPf-hRz64CNHgQl0tNf0k` — 69 assets featuring a cohesive WA limestone, warm timber, deep eucalyptus-teal, and native landscaping aesthetic). Inspect dimensions and subjects before importing: use high-resolution `2720×1530` (16:9) originals, exclude low-resolution files (e.g., `IMG_9931.PNG` at `413×275`), match subjects to slots (e.g., `IMG_9939.JPG` suits Hero/Residential; `IMG_9989.PNG` is commercial/industrial; close-up defect details like `IMG_0001.JPG` suit inspection/PCR/maintenance pages rather than Hero), optimize large originals (e.g., `IMG_9989.PNG` is 7.35 MB) into responsive WebP variants (`600w` / `1200w`) via the repo's image pipeline, and never add `"Illustration"` captions per `PRODUCT.md`.

## Guardrails

- Work on a dedicated feature branch off `integration/master-application-consolidation` (do not commit directly to `main`, alter live deployments, change pricing/commercial terms, modify database migrations, or touch `CF-Connecting-IP` / Turnstile security gates without separate approval).
- Preserve all existing authorization, relationship scoping, API contracts, booking validation, and WCAG 2.2 AA requirements.
- Verify changes with `pnpm check` and the relevant Playwright visual/accessibility tests, reporting exact results and any unrun checks.

## P0 — Functional & Data-Integrity UX Fixes

1. **Signup duplicate radio value (`apps/platform/app/routes/signin.tsx` / `signup.tsx`)**: Distinguish *"I own a residential property"* from *"I need a one-off inspection"* (currently both submit `value="ONB-RES-OWNER"`). Pass an explicit intent flag alongside the flow so downstream onboarding preserves the user's selection.
2. **Calculator numeric inputs (`apps/marketing/app/components/website-plans.tsx`)**: In `WebsitePriceCalculator` and `WebsiteIncomeCalculator`, replace immediate `onChange` clamping (`integer(..., 1, 100)`) with string editing state; parse and clamp on blur/submit while keeping live calculations safe on empty/partial input.
3. **Booking legal acceptance placement (`apps/platform/app/routes/book.tsx`)**: Move `<LegalAcceptance purpose="booking" />` out of the orphan 3rd cell of `.detail-grid`—place it cleanly inside the left `<div className="stack">` before submission, span it across both columns (`grid-column: 1 / -1`), or nest it cleanly in the summary `<aside>` beside the confirm button.

## P1 — Conversion, Flow & Navigation Improvements

1. **Mobile header primary CTA (`packages/ui/marketing-rebuild-nav.css`)**: Stop hiding `.pi-header-signin` completely below `640px`. Keep **My ProInspect** visible as the prioritized CTA beside the mobile menu trigger in both standalone and shared header modes, with *Book Now* placed inside the mobile menu quick actions.
2. **Header mode alignment (`apps/marketing/app/components/site-chrome.tsx`, `packages/marketing/website-navigation.ts`, `packages/marketing/public-navigation.ts`)**: Standardize CTA hierarchy and button styles between standalone (`WEBSITE_PRIMARY`) and shared (`PUBLIC_NAVIGATION`) header modes so **My ProInspect** is consistently prioritized. Either wire up `WEBSITE_SECONDARY` dropdowns in standalone mode or remove dead exports, and avoid duplicating *Contact Us* in both primary nav and action controls.
3. **Booking flow UX (`apps/platform/app/routes/book.tsx`)**:
   - Give `.step-track` real active/completed step state (`aria-current="step"`).
   - Replace hardcoded *"four service categories"* copy with the actual count of `availableCategories` (or generic phrasing).
   - Move date/slot availability selection *before* detailed tenant contact and confidential access instructions.
   - Display a concise inline reason next to the disabled submit button (`!categoryId`, request-only service, or missing `!slot`).
   - Add `disabled={!interactive}` to the `slotChoice` radios and `noticeConfirmed` checkbox to match all other inputs.
   - Focus/scroll to `<Feedback>` when server validation returns an error, especially on mobile.
4. **Prelaunch landing clarity (`apps/platform/app/routes/prelaunch.tsx`, `prelaunch.css`)**:
   - Replace the diagonal `↗` glyph on same-page `#register` anchor links with a down/right internal indicator and tighten repeated card CTA copy.
   - Add field-level validation error messaging instead of a single generic error alert.
   - Align `pl-*` color/focus tokens with the shared design token set.

## P2 — Design System, CSS & Brand Consistency

1. **Route-scope & consolidate CSS (`apps/marketing/app/root.tsx`, `apps/platform/app/root.tsx`, `packages/ui/*.css`)**:
   - Stop importing all 14–15 marketing, leasing, rental, print, and open-home stylesheets globally on every route (especially authenticated platform pages). Load route-specific sheets via route `links`.
   - Consolidate the overlapping `marketing-*.css` files into layered stylesheets (`tokens`, `base`, `components`, `marketing`), remove duplicate `.app-shell`/header rules and `!important` overrides, and unify responsive header breakpoints (`1023px`/`1100px`, `640px`/`540px`/`380px`).
2. **Unify tokens (`packages/ui/styles.css`, `portal.css`, `marketing-redesign.css`)**: Standardize on one teal (`#086e71`), one navy (`#142c41` or `#172b3b`), and one consistent focus-ring color on light surfaces (plus `#f0d2a3` on dark surfaces).
3. **Remove orphaned assets**: Confirm nothing imports `apps/marketing/app/components/home/*`, then remove or archive the unused components and 12 legacy `.jpg` files (~1.94 MB) in `apps/marketing/app/components/home/images/`.
4. **Brand chrome & error boundary**:
   - Standardize every wordmark descriptor to **PROPERTY SERVICES** (update `apps/platform/app/root.tsx`, `apps/platform/app/routes/home.tsx`, `signin.tsx`, `workspace.tsx`, and any remaining **PROPERTY OPERATIONS** strings).
   - Add `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />` to `apps/marketing/app/root.tsx`.
   - Wrap `apps/marketing/app/root.tsx`'s `ErrorBoundary` in `MarketingHeader` and `MarketingFooter` instead of `.auth-page`.
5. **Component & sidebar cleanup (`packages/ui/components.tsx`, `apps/platform/app/routes/workspace.tsx`)**:
   - Map validation field keys in `Feedback` to human-readable labels instead of printing raw keys.
   - Extract the imperative sidebar item builder (`items.push`/`items.splice`) from `workspace.tsx` into a declarative helper, drop the resetting `key={moreActive ? ...}` on `<details className="side-nav-more">`, and replace CSS pseudo-element chevrons with an accessible SVG icon.

## P3 — Accessibility (WCAG 2.2 AA) & Copy

1. Darken low-contrast base tokens at their source definitions so overrides aren't fragile: `.mkt-inclusion-index` (`#86a49a`, 2.70:1 → ≥4.5:1), `.mkt-card-number` (3.47:1 → ≥4.5:1), `.mkt-report-top` (3.35:1 → ≥4.5:1), and `.mkt-nav-caption` (3.98:1 → ≥4.5:1).
2. Darken `--mkt-teal` / `--pl-teal` eyebrow text on stone `#f5f3ee` from `#147b79` (4.58:1) to `#086e71` for safer contrast headroom.
3. Replace `opacity: 0.5` on disabled primary buttons (~2.25:1) with a neutral disabled surface and readable muted text.
4. Make `BrandImage` `alt` text contextual per usage on Home and remove the noisy leading `"Illustrative "` prefix where redundant.
5. Differentiate the two identical `/about` link labels on Home (*"Discover the ProInspect approach"* in `#home-introduction` and `#proinspect-approach`).

## Banner & Hero Improvements

1. Replace duplicate `residential.webp` usage on `apps/marketing/app/routes/home.tsx` with distinct, optimized WebP assets curated from the **Brand Images** Drive folder (`1n5TQInFBklSKPf-hRz64CNHgQl0tNf0k`) so Hero, Residential, and RoomShare each display unique photography matching the WA limestone/timber/deep-teal palette.
2. Add optional `objectPosition` / focal-point props to `BrandImage` so 16:9 originals (`2720×1530`) crop safely across `320px`, `390px`, `768px`, and `1440px`.
3. Sharpen the homepage hero primary CTA beyond an in-page scroll anchor (`#home-residential`) and create clearer visual hierarchy across the 5 `HomeServiceBanner` sections instead of repeating identical `button secondary` treatments.
4. Update `docs/PUBLIC_WEBSITE_DESIGN_GUIDE.md` so the Home reference matches the current streamlined residential layout, active routes, and updated **Brand Images** pipeline.

## Acceptance Criteria

- All P0 bugs fixed with unit/browser regression coverage.
- Wordmark reads **PROPERTY SERVICES** across all public, auth, and workspace routes (`rg "PROPERTY OPERATIONS"` returns zero matches in UI code).
- **My ProInspect** remains visible on mobile (`≤640px`) and consistent across standalone and shared headers.
- Selected **Brand Images** assets are optimized to WebP (`600w` / `1200w`), unique across homepage slots, and carry accurate, non-repetitive `alt` text with zero `"Illustration"` captions.
- Zero horizontal overflow at `320px`, `390px`, `768px`, `1024px`, `1100px`, and `1440px`.
- All text/UI color pairs meet WCAG 2.2 AA (`≥4.5:1` normal text, `≥3:1` large text/UI) without fragile cascade patches.
- `pnpm check` passes and Playwright screenshots are captured for desktop and mobile key flows (Home, Pricing/Calculator, Prelaunch, Sign Up, Booking, Workspace).
- Summarize completed changes, selected Drive asset mappings, deferred items, and any remaining blockers (such as LFS media recovery or `CF-Connecting-IP` handling).
