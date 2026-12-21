# Residential rental application

## How listings connect

The platform property page uses the published residential listing slug to open
`/properties-for-lease/residential/:slug/apply`. Listing readiness, external
application precedence, authority, notice and intake checks still run on the
server. The private link resolves the applicant and the application's stored
`listing_id`. Only that listing supplies the property card. Query strings and
submitted form fields cannot select another property.

The start page and private wizard share `rental-property-card.tsx`. The advertised
address, rent, availability, features and first ordered listing photo come from
the leasing tables. Photos use the existing published-photo endpoint. The card
shows current advertised terms, which can change during a draft. It omits
advertising details for listings that are no longer published. Application
records, evidence and staff review retain their existing access controls.

## Run a disposable demo

From the repository root with dependencies installed, Node 24 and Python 3,
build the platform once and start the demo. The platform build's existing
prepare-direct script can rewrite the local Wrangler configuration. To build
locally without that step, use the following commands.

```sh
npm exec --workspace=@proinspect/platform -- react-router build
npm run demo:rental
```

Wait for the demo property URL in the terminal. Open
[Courtyard House](http://127.0.0.1:5186/properties-for-lease/residential/managed-synthetic)
and follow the application link. Use fictional details and an address such as
`applicant@example.invalid`. The terminal prints private links for new drafts,
resuming and co-applicant invitations. Keep them private. The demo uses
disposable Miniflare D1 and R2 storage and blocks outgoing requests. Ctrl+C
stops it and discards the data.

Skip documents for a manual submission. The local demo has no live scanner.
Use the automated journeys below to test upload policies, scan results and
staff review with synthetic files. They require Playwright Chromium and a
fresh platform build.

```sh
node tests/runtime/managed-intake.mjs --browser
node tests/runtime/managed-intake.mjs --documents --browser
node tests/runtime/managed-intake.mjs --temporary --browser
node tests/runtime/rental-journey.mjs
```

## Release checks

No schema migration or production fixture is required. For a real listing,
confirm the published address, rent, availability, cover image and management
authority. Verify the approved intake mode and notice, private storage, email
delivery, retention settings and any required scanner configuration in the
target environment. Confirm the listing opens the expected start page and
that an application appears against the same listing in restricted staff review.
The marketing site hands off to the configured platform. Updating the marketing
build alone does not release the private wizard.
