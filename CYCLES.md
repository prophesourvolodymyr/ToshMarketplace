# CYCLES.md — ToshMarketplace

**Planned with user:** 2026-08-01

This project owns the marketplace service and future web/API platform. The F04-A/F04-B deterministic service migration from `../NotchinTosh/marketplace/` is verified; new marketplace implementation work belongs here, and the sibling copy remains preserved as reference code.

## Cycle 0 — Repository Foundation

- [x] Initialize the ToshMarketplace repository on `main`
- [x] Add `ECOSYSTEM.md` and repository ownership rules
- [x] Add `DOCKS.md` with marketplace states, boundaries, and verification
- [x] Define the migration boundary from NotchinTosh

## Cycle 1 — Reference Service Migration

- [x] F04-A core migration — copy the verified domain, catalog, storage, validation, HTTP, PostgreSQL, object-storage, and account-authorization service into the independent package
- [x] F04-B publishing migration — copy publishing, review, quarantine, signing, rate-limit, and deterministic lifecycle behavior with both test files
- [x] Preserve shared behavior — keep public exports, HTTP contracts, validation/signing semantics, immutable storage boundaries, authorization rules, and JSONB migration schema unchanged
- [x] Target verification — run `bun install --frozen-lockfile`, `bun run typecheck`, focused boundary tests 8/8, and full tests 22/22 with 0 failures
- [x] Security and file boundary — scan target source/config/migration paths and confirm no sibling imports, credentials, signing material, runtime data, or generated artifacts are tracked
- [x] Documentation evidence — record target ownership, preserved NotchinTosh reference status, exact Bun/Swift counts, and live-service limitations
- [x] Commit and push evidence — deliver the migration on `main` through `origin/main` after the documented checks pass

## Cycle 2 — Marketplace Service Completion

- [ ] Complete publisher dashboard and release operations
- [ ] Add production deployment configuration without committing secrets
- [ ] Verify external PostgreSQL, object storage, and Tosh account integrations
- [ ] Add operational evidence for quarantine, rollback, appeals, and audit retention

## Cycle 3 — Public Web Marketplace

- [x] Build anonymous public catalog and static product/widget pages
- [x] Refine public catalog with white-canvas black-ink styling, frosted-glass surfaces, and restrained blue/mint/coral actions
- [x] F04-C persistent rail and web-parity preview slice — fixed desktop rail, isolated signed-in library viewport, signed-out gating, persistent Discover/Work/Play/Create/Develop/Categories/Updates tabs, product ratings, four replaceable screenshot slots, View/preview-only Install actions, and explicit non-mutating Manage/Uninstall feedback; checked 2026-08-03 with `bun run typecheck`, focused web suite 13/13, full suite 35/35, Chromium desktop card/detail/gallery checks, signed-in action feedback, and 390x844 narrow-menu overflow checks
- [x] Apple-like individual app pages — full-width gradient hero, white metadata band, fixed marketplace rail, immersive detail surface, and host-specific bridge placeholder galleries; human visual review remains pending
- [x] Discover category accordion — responsive five-panel All/Work/Play/Create/Develop interaction with hover, focus, click filtering, keyboard arrows, and reduced-motion fallback; human visual review remains pending
- [x] F04 documentation ownership sync — added local DOCKS for F04-A, F04-B, F04-F, and F04-G; retained F04-D/F04-E as host-owned references; removed completion evidence from F04 DOCKS and kept implementation evidence in cycle tracking
- [x] Product page host bridge gallery refinement — replaced widget detail cards with one section per supported host, six scrollable bridge placeholders in different proportions per section, and no widget implementation metadata; human visual review remains pending
- [x] Category accordion refinement — kept All/Work/Play/Create/Develop labels visible in every state and increased panel rounding while retaining keyboard, focus, click, hover, and reduced-motion behavior; human visual review remains pending
- [x] App-card screenshot grid refinement — kept four public screenshot slots inline while changing each tile to a vertical 4:5 composition, including the narrow layout, without introducing page overflow; human visual review remains pending
- [x] Host bridge placeholder interaction — added LaunchinTosh/NotchinTosh host headings, independent horizontal scrolling, Arrow Left/Right navigation, and reduced-motion behavior; human visual review remains pending
- [x] Restored per-bridge tilt interaction and reduced product-page copy — every bridge placeholder now tilts on pointer movement, centers on keyboard focus, resets on exit, skips touch and reduced-motion tilt, and the gallery copy is limited to Bridges and host names; verified with `bun run typecheck`, `bun test` (37/37), and Chromium pointer/focus/reduced-motion smoke checks; human visual review remains pending
- [ ] Add host compatibility filtering and deep-link installation handoff
- [ ] Add authenticated publisher dashboard
- [ ] Verify public/private metadata and privacy boundaries

## Cycle 4 — Host Clients

- [ ] Build versioned Swift marketplace client contracts
  - [ ] Apply the approved host-logo and monochrome marketplace presentation
- [ ] Add NotchinTosh embedded client and installation flow
  - [x] Local NotchinTosh Marketplace Settings preview slice — implemented in the sibling host with local signed-in fixtures, loading/empty/unavailable states, app detail/back navigation, persistent tab/category/update routes, four screenshot slots, ratings, preview-only manage/uninstall feedback, and generic app-settings blueprint; native `swift build`/`swift test` checked with 54 passing tests (focused Marketplace contract slice 28/28), human visual/accessibility review remains pending
  - [x] F04 documentation boundary — service and public-web ownership now lives in ToshMarketplace; native client and host runtime remain linked to NotchinTosh/ToshHost
- [ ] Add host-specific component filtering, permission handoff, update, rollback, and quarantine
- [ ] Add additional Tosh host clients only after their host contracts are verified

## Cycle 5 — F05 Marketplace Economy Documentation

- [x] Draft the F05 feature tree and decision points
- [x] Confirm the free base Tosh host and any-supported-host Developer Mode rule
- [x] Confirm Tosh+ ordinary all-marketplace access and Tosh++ ordinary-plus-premium access
- [x] Confirm premium `++` products use a distinct marketplace tab
- [x] Confirm engagement allocation plus a capped favorite-app boost
- [x] Replace the fixed `$6` idea with a versioned net-receipts pool contract
- [x] Confirm deferred KYC: publish and accrue first, verify only when requesting withdrawal
- [x] Confirm on-demand withdrawals with no Tosh threshold and no automatic monthly transfers
- [x] Confirm global catalog with country/currency-gated withdrawals
- [x] Create comprehensive F05 root and child DOCKS.md documents
- [x] Update the feature index with F05 ownership and dependencies
- [x] Define the shared Marketplace web/native style extension and link F04/F05/host docs to its authority
- [ ] Human review of F05 product, economic, legal, and provider decisions
- [ ] Set the Tosh++ price, currency offers, trials, discounts, and upgrade/downgrade policy
- [ ] Set the published pool-rate percentages, qualified-action allowlist, usage caps, and favorite boost cap
- [ ] Decide installed-app behavior after a consumer entitlement expires
- [ ] Select the production Connect account controller, payout schedule, tax adapter, and supported withdrawal countries
- [ ] Complete legal/tax review of deferred balances, publisher terms, global payouts, and money-movement obligations

## Cycle 6 — F05 Marketplace Economy Implementation

F05 implementation starts after the F04 service and account boundaries are implemented and human-reviewed. The child documentation is the source of truth for each slice.

- [ ] F05 — Tosh Marketplace Economy
  - [x] F05-A — Tosh Account and Developer Status (Prompt: `prompts/F05-marketplace-economy/F05-A-B-phase-1-account-and-publisher-dashboard.md`)
    - [x] Account domain, ownership, Developer Status, idempotency, audit, and namespace boundaries
    - [x] Authenticated account and publisher API routes with safe errors
    - [x] Local fixture account/settings surface
  - [x] F05-B — Publisher Dashboard and Earnings Surface (Prompt: `prompts/F05-marketplace-economy/F05-A-B-phase-1-account-and-publisher-dashboard.md`)
    - [x] Typed F04 product/release/review projections
    - [x] Deterministic earnings, statements, and withdrawal provider boundaries
    - [x] Private dashboard web surface with responsive and safe state behavior
  - [ ] F05-C — First-Party Player Release
  - [ ] F05-D — Production API, Storage, and Deployment
  - [ ] F05-E — Swift Marketplace Client and Host Handoff
  - [ ] F05-F — Verification, Permissions, Installation, and Updates
  - [ ] F05-G — Trust, Source, Moderation, and Appeals for the Economy
  - [ ] F05-H — First Marketplace Release Acceptance
  - [ ] F05-I — Tosh+ / Tosh++ Billing and Entitlements
  - [ ] F05-J — Deferred Developer Withdrawals
  - [ ] F05-K — Engagement Attribution and Revenue-Share Ledger
  - [ ] F05-L — Refunds, Disputes, Reserves, Tax, Fraud, and Compliance
  - [ ] F05-M — Developer Earnings Statements and Withdrawal Dashboard

## Cycle 7 — Liquid web client and test accounts (2026-12-03)

Checks run: `bunx tsc --noEmit` (the body of `bun run typecheck`) passed and `bun test` passed 66/66 (7 files, 661 assertions) after the last source edit. Browser checks ran in Chromium only, desktop 1440x900, against `bun run web` on a scratch port; captures are in /tmp/tosh-shots/web/final/.

- [x] Read-only mount of the website `site/` directory at `/site/` (`src/web/static-site.ts`): GET/HEAD only, extension allowlist, no dotfiles, traversal and symlink-escape safe, directory index with a deterministic `tosh:marketplace` meta injection, configurable by `TOSH_SITE_DIR` or the `siteDirectory` option (the sibling `../ToshWebsite/site` is the dev default only); 12 focused tests on a temp directory fixture
- [x] The shell loads the website tokens and mounts the shared capsule outside `#app` on every SPA route, including `/account` and publisher dashboard routes (shell composition unit-tested; the catalog routes loaded in Chromium)
- [x] Menu bar round trip through the merged dev server in Chromium: website, Marketplace, then the NotchinTosh link and the logo back
- [x] Four-product fixture (adds Quiet Timer and Glance Notes), Free / Tosh+ / Tosh++ access chips, hosts NotchinTosh and Clippytosh, compatibility line (unit-tested; Discover seen in Chromium)
- [x] Test accounts Ava, Max, Nova, and signed out: footer account card, accessible chooser (Escape, outside click, focus trap, page and capsule made inert), plan and Developer chips, per-account library and Updates count (Chromium: 2 / 1 / 3), tab-session persistence across reload, entitlement copy on install previews. Install-preview notices, Open/Manage/Uninstall notices, and product-detail installed states are unit-tested only
- [x] Liquid rail in Chromium: floating glass panel with refraction, banner with the real Tosh logo, accent tiles, selected-row capsule, plain background-free collapse icon
- [x] Rail collapse, resize, and persistence rules (clamp 200–380, default 240, snap under 150, ±16 px keys, Home/End, session storage) as a pure module with unit tests
- [ ] Not tested in a browser: drag resize, double-click reset, snap-collapse, Alt+S, the collapsed reveal icon, persistence of the rail layout, overlap at 200 and 380 px
- [ ] Not tested: WebKit, 390x844, signed-in product detail, reduced-motion / reduced-transparency / increased-contrast, `/account` and the publisher dashboard after the shared-shell rewrite of `account.ts`, the DOM morph and shell controller (no DOM test harness)
- [x] Fixed after the first review: the signed-in rail account card spans the rail width, and the Updates count badge sits next to the page title (seen in Chromium: Nova card and Updates page)
- [ ] `catalog.css` still holds rules that `liquid.css` supersedes (old white rail, anchor-style detail tabs, `.rail-brand__mark`); prune after review
- [ ] Human review of the liquid rail, banner, chooser, segmented detail tabs, and the ambient glow behind the rail over the light canvas
- [x] Light liquid rail (user: "too dark"): the rail is now frosted white glass with dark ink (`--rail-ink*`, `--rail-fill*` tokens), refraction kept, accent tiles unchanged, dark badge; the narrow menu sheet is opaque light; reduced-transparency uses an opaque light panel and increased-contrast a white panel with a dark edge (those two media paths were not rendered). The menu capsule and the account chooser stay dark smoked glass
- [x] Rail reaches the top (user: "resize to the top"): from 1180 px wide the rail starts at the capsule's top edge and the capsule is centered in the space to the right of it (it follows the rail while it collapses, expands and is dragged, because both read `--rail-footprint`); below 1180 px the rail stays under the capsule. Checked in Chromium at 1180, 1280, 1452 and 1800 px: no overlap, no link overflow; at 1179 px the old placement
- [x] Slide-in (user: "make it slide in as I go on the page"): the rail slides in from the left with a fade (780 ms, spring-like ease) when the page opens; it does not replay on tab or route changes (same node, no animation after clicking Work); disabled under reduced motion. Read as "when the page opens"; a scroll-triggered version was not built
- [x] Product pages: the "Back to catalog" pill sits below the capsule instead of behind it (checked at 1452 px)
- [x] Signed-in profile card (user: "the pills seem to go over the border, doesn't look good"): the rail card no longer holds pills; it shows the avatar with a plan ring (Tosh Free neutral, Tosh+ blue, Tosh++ violet), the name, and one truncating text line "Tosh++ · Developer" (plan and Developer coloured). Checked in Chromium for Ava, Max and Nova at 1452 px: the line stays inside the card, no overflow. The chooser rows keep their plan chips
- [ ] Not tested after the light retheme: Chromium refraction over fast scroll, WebKit, the reduced-transparency and increased-contrast rendering, rail drag-resize at 380 px with the capsule shift, the 200 px minimum width with the signed-in library
