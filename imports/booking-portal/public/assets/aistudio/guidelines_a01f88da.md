# ProInspect | Public website design guidelines

**Figma adaptation of the owner-authorised Public Website Design Guide v1.1 (29 November 2026).** Source: `docs/PUBLIC_WEBSITE_DESIGN_GUIDE.md`, frozen Home visual reference `bfcf1969e639aea0a69978781ce83ffa9dc2db9f`. This is a design reference, not a production-release or commercial approval. The repository and authorised terms are controlling. Use this file as persistent Make guidelines. The companion `residential-page.md` specifies the single Residential landing page; `design-tokens.json` supplies machine-readable reference values. This adaptation is not a verbatim copy of the original guide.

## 1. Brand and editorial direction

Use the existing Home page as the master visual framework. The visual identity is premium, practical, reassuring, property-focused and editorial rather than a technology dashboard. Preserve the global header, compact footer, existing colours and typography, professional property photography, generous spacing, editorial heading hierarchy, restrained cards, alternating white/stone/deep-green backgrounds, split image/text features, icon-based commitments and clear customer actions. Each landing page tells its own subject-specific story; do not copy the Home page's exact narrative into every route.

Do not introduce a different palette, decorative gradients, glassmorphism, large pill-shaped cards, a new logo, gratuitous shadows, fabricated metrics, testimonials, guarantees or accreditations. The existing text wordmark is **ProInspect** with small uppercase **PROPERTY SERVICES** below it. Use real brand artwork if supplied; do not invent a logo.

## 2. Public marketing colour system

Exact source values from marketing-redesign.css, marketing-public-refresh.css and marketing-rebuild-nav.css. These are public-site tokens, not the authenticated portal palette.

| Token | Hex | Role |
| --- | --- | --- |
| Deep green | #102E35 | Header, dark editorial features, footer |
| Ink | #142F38 | Main headings and dark text |
| Brand teal | #147B79 | Icon strokes, accents and selected component treatments |
| Gold | #E6BD84 | Primary hero/header action, eyebrow on dark bands |
| Stone | #F5F3EE | Neutral hero and alternating sections |
| Sage | #E9EFEC | Subtle surfaces and navigation hover |
| White | #FFFFFF | Primary surface, cards and text on dark |
| Border | #DCE5DF | Thin card and divider lines |
| Body | #4A6067 | Editorial paragraphs on light surfaces |
| Hero body | #425961 | Hero introduction |
| Link | #135B60 | Inline links on light surfaces |
| Dark band text | #F5F6EF | Heading, paragraph and link on deep green |
| Gold button text | #17323A | Text on warm-gold CTA |
| Focus on dark | #F0D2A3 | High-visibility focus ring and active nav |
| Focus on light | #0E6A65 | Card / menu focus treatment |
| Hero hover | #F0CFA0 | Gold hero button hover |
| Header hover | #F3D29E | Gold header button hover |

Use colour purposefully. Keep dark-green bands substantial, not numerous little boxes. Check WCAG 2.2 AA contrast (4.5:1 normal text, 3:1 large text) and visible focus; never rely on colour alone. Do not use gold as ordinary body text on white.

## 3. Typography

The source font stack starts with Inter, then system sans-serif fallbacks. Use Inter in the prototype; if unavailable, use a compatible system sans and flag the substitution. Font files are not supplied. Source root headings use weight 650; eyebrow weight 750; body regular; inline links 700; buttons 650. Use optical balance and natural wrapping rather than forced uppercase headings.

| Role | Source CSS specification | Figma desktop approximation (16px root) |
| --- | --- | --- |
| H1 | clamp(2.45rem, 4.1vw, 4rem), line-height 1.08, tracking -0.045em, max 15ch | 59px at 1440px, 64px max, 650, 108% line height |
| H2 | clamp(1.9rem, 2.8vw, 2.85rem), line-height 1.16, tracking -0.035em | 40px at 1440px, 650, 116% |
| H3 | 1.23rem, line-height 1.35, tracking -0.02em | 20px, 650, 135%; featured cards can reach 24-26px |
| Hero lead | 1.06rem, line-height 1.8, max 53ch | 17px, 180% |
| Body | editorial line-height 1.8 | 16px, 180% |
| Card body | 0.94rem | 15px, 180% |
| Eyebrow | 0.69rem, 750, tracking 0.15em, uppercase | 11px, 750, 15% letter spacing |
| Breadcrumb | 0.78rem | 12.5px |
| Inline link | 0.9rem, 700, line-height 1.5 | 14.4px, 700, 150% |
| Button | 0.87rem, 650, line-height 1.3 | 14px, 650, 130% |

Use one H1 per page, H2s for major bands, H3s for cards and subordinate sections. On mobile the H1 minimum from source is about 39px and H2 about 30px; reduce only if needed for fitting/legibility and preserve hierarchy. Do not compress body text to fit.

## 4. Layout and responsiveness

- Maximum main content container: 1320px. Header content max: 1680px. Use fluid centred containers. For a 1440px canvas use 60px side gutters where the 1320px container fits. Suggested mobile gutter 20px; this is a prototype decision, not a literal CSS token.
- Main hero: warm stone, breadcrumb above, two columns 1:1.06, gap clamp(32px, 5vw, 80px), vertically aligned. Non-Home padding about 26px top / 72px bottom, breadcrumb margin-bottom 45px. The hero photo aspect ratio is 1.22:1, Home hero 1.12:1, 3px radius, object-fit cover. Editorial H1 max width 15ch, lead max 53ch.
- Section vertical padding: clamp(56px, 6.5vw, 96px). Section heading max 780px; heading paragraph max 64ch; heading-to-content separation about 45px. Allow the story to breathe. Use full-width bands with contained content; do not box the whole page.
- Cards: use consistent crops (1.65:1 two-column, 1.45:1 three-column reference), restrained 1px #DCE5DF borders and 3px corner radii for photo cards. Equal-height cards, H3, short copy, meaningful link; keep actions aligned. Card body padding about 19-29px. Use two/three-column or accessible responsive lists. For eight equal categories a 2-column desktop grid or 3-column 3/3/2 balanced layout is allowed; do not make the text too narrow. Use source-like line icons only where useful. Icons are not replacements for category text.
- Split features: use meaningful photo or approved/labelled synthetic report, with text beside it. Alternate media position if it preserves reading order. Typical gap 48-80px. No excessive whitespace or decorative clutter.
- Process: numbered, ordered steps with descriptive headings, thin top dividers, approximately 22px top padding, teal number treatment. Four steps in an even row on wide screens, two columns on tablet, stacked on mobile (prototype adaptation).
- Commitment: three icon/heading/copy columns with 36px simple outline icons and thin top rules. Stack on mobile.
- Header: deep green, upper identity row min-height 64px, brand left and gold Contact Us right. Lower navigation row min-height 46px and centre-aligned, thin translucent divider. At <1024px use Menu disclosure (44px minimum); upper row approx 60px. Sticky header, no layout jump; not sticky on very short viewports. Preserve actual navigation and release gates. Active Residential link gold underline/text, clear keyboard focus. Dropdowns close on Escape and restore focus; do not hide critical actions on mobile.
- Footer: compact deep-green global footer, inverse wordmark, existing short company introduction, Help Centre, About Us, Contact Us, company ABN/ACN line. Avoid invented footer sections.
- Primary action in hero/header: gold #E6BD84, text #17323A, 8px base button radius, 44px minimum hit area. Inline secondary link #135B60 with a small directional arrow and underline on hover/focus. Other existing button variants may use teal #086E71 on white, secondary white with border, or light/outlined treatment on dark. Use gold sparingly; no new checkout CTA.
- Test 1440px desktop, 768px tablet, 390px mobile and 320px narrow mobile. Stack hero and split features below ~800px; stack service/commitment cards at <=760px. Avoid horizontal overflow, cropped text, clipped menus or tiny hit targets. Use responsive grid/flex or Figma Auto Layout with fill/hug constraints, not fixed-position content.

## 5. Reusable components and variants

Reuse existing library components if provided, otherwise define once and instance them. In Figma Design, maintain editable text, vectors, named variables, text styles, nested Auto Layout and clear layer names. In Make, implement reusable semantic components and CSS tokens, using responsive CSS grid/flex. Do not rasterise the whole UI or use screenshots as the page.

| Component | Required structure / variants |
| --- | --- |
| MarketingHeader | Desktop/mobile; logo/wordmark, Contact Us, navigation, active/default/hover/focus, open/closed menu |
| EditorialHero | Breadcrumb, eyebrow, H1, lead, primary action, secondary link, photo; desktop split/mobile stacked |
| ServiceSection | Background white/stone/deep; eyebrow, H2, optional lead, contained content |
| ServiceTiles / ServiceCard | Photo and/or line icon, title, description, descriptive action; image crop consistent; default/hover/focus |
| ServiceFeature | Split image/text, white/stone/deep, optional report preview and label |
| ServiceProcess | Number, heading, practical copy; ordered steps |
| SubscriptionFeature | One-off versus existing Residential optional support; scope and terms status; info/enquiry only unless approved |
| ServiceFaq / MarketingFaq | Question, accessible disclosure trigger, answer, expanded/collapsed, hover/focus |
| ServiceCta | Deep-green closing band, eyebrow, H2, lead, real action, optional secondary |
| MarketingFooter | Compact global inverse brand, existing links, company identifiers |

## 6. Imagery and data

Reuse existing approved optimised property photography first. Use suitable Western Australian residential exteriors, interiors, keys, property support and shared living settings; no identifiable tenant records, actual customer reports, fake listing addresses, or staged claims of performed work. The `asset-brief.md` lists source asset references and intended use. Any newly generated or substituted image is a concept pending review. Real media needs rights/consent approval. Use descriptive alt text for meaningful images and empty alt text for decorative images; provide stable dimensions, responsive crops and lazy loading below fold. Icons use a consistent simple outline language, not large repetitive illustrated houses.

Report mock-ups must say "ILLUSTRATIVE EXAMPLE - not an issued report or approved statutory form." Use a fictional room/item and simple neutral placeholder for photo; no real names, signatures, addresses, dates tied to actual clients or simulated official statutory forms.

## 7. Service and publication boundaries

The prototype is presentation only. Preserve approved public facts, catalogue names, service availability, route IDs, permissions, pricing gates, legal approval states and controlled production policy. Individual service prices are available through sign-in or tailored quote, not public fixed prices. Requesting a service does not confirm an appointment. Lawful access, scope, price and availability must be agreed before work proceeds. The landlord/appointed agency retains tenancy, statutory and expenditure decisions. ProInspect does not hold bonds or determine claims. Specialist/trade work needs separate approval; trades/materials are separate unless expressly included. Residential subscription inclusions are defined by the agreed schedule, not unlimited service. Free account creation does not start a paid plan. Co-Living is separately scoped and quoted; not a per-room subscription. No automatic rent collection, paid checkout, guest bypass, entitlement or activation. Retired or proposed markets must remain editorial/enquiry only where permitted; do not redesign operational booking, application or portal templates.

Residential publication flag is currently false in `packages/marketing/pricing-publication.ts`; the proposed plan information may be explored but this mockup must not publish prices or invite purchase without approval. The internal owner-confirmed terms are in `residential-page.md` for constraint checking only. Do not put those figures on the public concept unless the owner separately authorises display.

## 8. Acceptance checklist

- One H1, semantic landmarks, clear H2/H3 hierarchy, contextual breadcrumb, valid descriptive links, global chrome.
- 320/390/768/1440 widths; no overflow or clipping; coherent reading order and responsive imagery.
- Keyboard-operable dropdown and accordion, visible focus, minimum 44px targets, contrast, no colour-only information, reduced-motion support.
- Correct eight category routes, real links, no fake listing, unsupported offers, implied regulatory approval or unapproved pricing/purchase; no private customer data.
- In Figma Design, all text/layers editable, component instances and variables/styles used; in Make, components and semantic structure reusable. Inspect desktop and mobile visual output. Record unresolved media/licensing/production acceptance gaps. A design is not a verified or live deployment.
