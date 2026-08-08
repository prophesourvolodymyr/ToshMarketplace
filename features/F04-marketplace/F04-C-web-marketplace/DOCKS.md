# F04-C — Public Web Catalog

F04-C is the anonymous, same-origin Tosh Marketplace catalog and public product/widget detail surface owned by `ToshMarketplace/`. It presents safe public metadata and host compatibility context without executing widget code or pretending that package artifacts are browser assets.

## What We Build

- A framework-free browser module bundled by Bun from `src/web/catalog.ts`.
- Catalog routes at `/` and `/catalog`, and product routes at `/products/:id`; other browser paths return a safe 404.
- Typed route state preserving search text, selected host apps, page, page size, and detail return context.
- API calls to the existing public `/v1` contracts only:
  - `GET /v1/catalog/products?q=&hostID=&page=&pageSize=`
  - `GET /v1/hosts`
  - `GET /v1/products/:id` or `GET /v1/products/:id?hostID=`
- Safe public catalog cards and product detail view models that discard private and artifact metadata.
- Host app logo picker using public host icon placeholders instead of a host dropdown; the all-apps state or one or more selected host apps are reflected in the URL and results.
- App Store-like product cards with a product logo at the left, concise identity and actions at the right, a product rating beside the description, four replaceable safe 16:9 preview slots, and a compact footer.
- A persistent desktop rail that keeps navigation, the signed-in app library, and the selected tab visible while the public workspace scrolls independently.
- A signed-in preview library sourced from `INSTALLED_APPS`, with public detail links and explicit manage/uninstall preview controls that never mutate installed state.
- Explicit loading, ready, empty, no-hosts, unavailable/not-found, API-error, and offline states with retry/reset actions.
- Accessible semantic markup, visible focus, keyboard navigation, stable loading skeletons, reduced-motion support, and responsive desktop/narrow layouts.
- An injectable same-origin web handler, fake-backed `bun run web` fixture, and deterministic browser contract tests.

## Ownership and Reference

`ToshMarketplace/` is the long-term implementation owner. [`../../../../NotchinTosh/features/F4-MArketplace/F04-C-web-marketplace/DOCKS.md`](../../../../NotchinTosh/features/F4-MArketplace/F04-C-web-marketplace/DOCKS.md) is a behavioral and requirements reference only. It is not a runtime dependency, is read-only, and must not be imported or copied into web assets.

## Architecture

```text
src/web/index.html + catalog.css
             │
             ▼
src/web/catalog.ts
  ├── parseRoute/catalogURL/productURL
  ├── typed MarketplaceAPI client
  ├── safe catalog/detail view-model projection
  ├── UI state machine and retry-preserving route state
  └── escaped DOM rendering and event wiring
             │ same-origin fetch
             ▼
createMarketplaceWebHandler
  ├── delegates /v1/* to unchanged createMarketplaceHandler
  ├── serves known CSS/JS assets
  ├── serves shell for /, /catalog, /products/:id
  └── safe 404 for all other paths
             │
             ▼
CatalogService / Memory fixture
```

The browser owns presentation state only. It does not filter catalog results, select releases, infer compatibility from artifacts, read package files, execute generated widget output, access credentials, or import sibling repositories.

The rail account state is presentation-only. Signed-out markup contains the account footer but no individual app rows. Signed-in markup contains one row per local `INSTALLED_APPS` fixture, installed/latest version context, update indication, a public product detail link, Manage preview, and Uninstall preview controls. Preview notices are local render state; they do not call `/v1`, persist, launch, install, or remove an app.

## Routes and URL State

| Route | Meaning | State behavior |
|---|---|---|
| `/` | Catalog entry point | Equivalent to `/catalog`; preserves `q`, repeated `hostID`, `page`, and `pageSize` |
| `/catalog` | Catalog page | Search and host controls update this URL; reset returns to safe defaults |
| `/products/:id` | Product detail | Carries zero or more return `hostID` values; a single selected host scopes the detail request, while multiple selections return to the full selection |
| Other path | Not found | Browser app shows a readable safe 404 only when served by the handler |

`parseRoute()` clamps invalid page/pageSize values to the service defaults (page 1, page size 24, maximum page size 100), deduplicates repeated host IDs while preserving their first-seen order, and records a single host as the detail request scope. Product links carry the selected host set and current search text. The detail back link restores the catalog URL and context.

## Public API and View-Model Boundary

The browser client checks `Response.ok`, parses the existing `apiVersion: "v1"` envelope, and uses sanitized typed errors containing only endpoint kind/status and safe copy. It never displays API-provided error messages that could reveal private details.

Catalog cards retain only product ID, publisher display name, name, icon label, short description, tags, widget count, compatible host IDs, and current public versions. Detail models retain public product fields, screenshots/widget preview descriptors, public component host/package/bridge/release-channel values, release version/notes/compatibility, widget name/icon/description/preview/sizes/states, declared capabilities, and optional source/license/support/privacy links.

The detail renderer never copies or displays `release.artifact`, `objectKey`, digest, signature, public-key, publisher contact email/signing key, settings/actions/ports, review/submission, unpublished, or runtime data. `WidgetPreview.path` is untrusted. `safePreviewURL()` returns `undefined` for service-provided paths in this phase; previews use a safe text/icon fallback and no path reaches `img.src`, CSS URLs, DOM attributes, or visible text.

A selected host is compatible only when the server response provides that host in `compatibleHostIDs` and returns a host-scoped component. If no component is returned, the UI says the product is incompatible/unavailable for that host, shows valid alternative host/download context only, and renders no install/deep-link CTA. Missing host data never becomes universal compatibility.

External links are allowed only for source, license, support, privacy, and host download URLs after `http:`/`https:` validation. `deepLinkScheme` is never rendered as an installation link.

## UI Structure and Visual Direction

This section is governed by [`../../../STYLES.md`](../../../STYLES.md). Use that extension as the implementation authority for the system font, semantic tokens, four-point spacing, Apple-like product detail hierarchy, TiltedCard widget previews, AccordionGallery category discovery, motion, responsive behavior, and accessibility. The requirements below bind those shared rules to F04-C's public-safe route and view-model boundary; they do not create a second visual system.


The visual direction is a white-canvas, black-ink, frosted-glass catalog with restrained color reserved for actions, status, host selection, and editorial accents. It is calm and editorial without presenting internal marketplace implementation details.
Structural chrome uses near-black glass for wayfinding; the workspace uses white and translucent surfaces with blur, soft shadows, and blue/mint/coral accents that preserve readable contrast.

- A black masthead rail contains the Tosh Marketplace wordmark and a compact public-metadata context line.
- On desktop, the rail is a fixed viewport-height column. Its header, search, navigation, and account footer remain fixed; only the signed-in library viewport can scroll inside the rail. The workspace receives the rail-width offset and remains the document-level content scroll surface.
- On narrow layouts, the rail returns to the existing sticky top chrome. Signed-in app rows are available inside the open bounded menu, while the collapsed rail exposes no second document scroll region.
- The discovery controls use a text search plus a horizontal host-app logo rail. Every active host is a selectable logo-only tile with a placeholder mark, accessible name, selected state, and keyboard-operable button behavior. The all-apps tile is the default; selecting additional tiles adds them to the filter, selecting an active tile again removes it, and selecting all apps clears the set. Host names are not rendered as visible picker copy. There is no host dropdown.
- The catalog keeps an asymmetric featured-result band, then an intrinsic responsive product grid.
- Each product card is a consistent vertical composition. The product placeholder logo sits on the left of the identity row; the publisher and title sit on the right; the rating is beside the description; `View` and a truthful disabled preview-only `Install` button sit below the identity; four equal replaceable vertical 4:5 preview tiles sit inline below the actions; the footer contains only widget count, compatibility summary, and a single latest-version summary.
- Cards never show component IDs, bridge IDs, package formats, per-host version rows, signing data, artifact paths, or runtime details. The public card is a product discovery surface, not an implementation inspector.
- Product detail is an immersive full-width preview/identity surface on wide windows and stacks the hero, stats, tabs, and widget cards on narrow windows. Detail compatibility remains explicit and does not invent an installation handoff.
- Compatibility appears as labeled text and status indicators, never color alone.
- Semantic CSS variables are required for `canvas`, `surface`, `surfaceSecondary`, `textPrimary`, `textSecondary`, `textTertiary`, `separator`, `accent`, `success`, `warning`, `danger`, and `focusRing`.
- The web font stack follows the shared design system: `-apple-system`, `BlinkMacSystemFont`, `sans-serif`; code-like values use `ui-monospace`, `monospace`.
- Spacing follows the four-point grid; product cards preserve a stable vertical ratio and keep four vertical preview tiles inline inside the card at desktop and 390px narrow widths.

### Host bridge placeholder galleries

Individual product routes keep the shared marketplace rail: the desktop rail remains fixed beside a white document canvas, while narrow layouts use the existing sticky top rail. The app identity owns the content surface through a full-width product hero without removing marketplace wayfinding.

- The hero is a full-bleed product-specific gradient with the public app icon, `For {category}` eyebrow, product name, short description, publisher, `Free · Public metadata` context, Share action, and preview-only Install action. The icon, title, and actions remain readable over the gradient at every width.
- A white information band follows the hero. It presents ratings, category, developer, widget count, release, and compatible-host count as six labeled stats; labels and supporting copy remain present so meaning is not conveyed by color alone.
- Product detail tabs remain keyboard-operable inside the white surface. Overview contains only the host bridge placeholder gallery; ratings, release notes, and privacy sections keep their existing safe metadata boundaries.
- The overview uses a minimal `Bridges` heading. It creates one host subsection for every host represented by the product's public components, using the public host display name (for example, LaunchinTosh and NotchinTosh) as the only subsection heading.
- Each supported-host subsection contains exactly six empty bridge placeholders in compact, square, wide, tall, large, and banner proportions. The placeholders intentionally do not show widget names, descriptions, screenshots, supported-size chips, capabilities, release data, or package details; they are reserved visual slots for later bridge previews.
- Every placeholder has a restrained pointer tilt: pointer position maps to up to 10 degrees of X/Y rotation and a 1.035 scale, focus uses a centered 1.02 scale, and pointer exit/focus exit returns to a flat card. Touch input does not tilt. Reduced motion removes tilt, scale, and transition while preserving the slots and focus state.
- Each host subsection is an independent horizontal scroller. Arrow Left and Arrow Right move its scroll position, focus remains visible on the gallery, and reduced motion disables smooth scrolling and scroll snap without changing the six placeholder slots.

### Accordion category discovery

The Discover and Categories surfaces use one shared five-panel category accordion for All, Work, Play, Create, and Develop. The selected route category is expanded on first render.

- On desktop, panels sit in one horizontal row with perspective, muted inactive artwork, one expanded active panel, a bottom label that remains visible for every panel, and a white focus ring. Hover, focus, and pointer entry move the expanded state without hiding category names; clicking a panel updates the category query and filters the public results.
- Category panels use generous rounded corners (30px in the web extension) and retain their names in active, inactive, focused, hover, and reduced-motion states.
- Arrow keys move focus and the expanded state in document order, wrapping at either end. Enter and Space activate the focused category through the same click path.
- On narrow layouts the accordion becomes a vertical stack with one expanded panel and no document-level horizontal overflow. Reduced motion removes panel tilt, parallax, and stagger while preserving selected state, focus, names, and labels.


## States and Behavior

| State | Catalog behavior | Detail behavior |
|---|---|---|
| Loading | Replace results with stable skeleton cards; no stale result markup | Replace detail with stable skeleton sections; no stale detail markup |
| Ready | Search form, host-app logo buttons, persistent tabs, reset controls, result summary, concise product cards with ratings/View/Install and four preview slots, detail links, and the accordion category surface | Full-width Apple-like product hero, six labeled public stats, detail tabs, a host bridge placeholder section for each supported host, six scrollable bridge slots per host, safe ratings/notes/privacy metadata, and no widget implementation details |
| Empty | Explain no matching products; expose text and host reset controls | Not applicable |
| No hosts | Keep catalog/detail public metadata readable, say host compatibility is unavailable, never claim universal compatibility | Same; no install/handoff action |
| Not found/unavailable | N/A | Readable unavailable page with catalog link and preserved route/search context |
| API error | Safe endpoint-specific copy, retry action, preserve query/host URL state | Same, preserving product/host/return context |
| Offline | Say public metadata is unavailable offline; no cache or network-dependent handoff | Same; retry returns to the same route |
| Incompatible selected host | Cards may remain discoverable only when returned by service; detail explicitly says unavailable for selected host | No component/install/deep-link CTA; valid alternative host/download context may remain |

### Signed-In Preview Library

| State | Appearance | Behavior |
|---|---|---|
| Signed out | Account footer and sign-in action; no individual app rows | Public catalog/detail content remains available; no private library markup is rendered |
| Signed in | Bounded app-library viewport between navigation and account footer | Renders every local fixture row with logo, name, installed version, update indication, Open/details link, Manage preview, and Uninstall preview |
| Manage preview | Inline `role="status"` notice in the selected row | Explains that settings remain host-owned; fixture row and account state remain unchanged |
| Uninstall preview | Inline `role="status"` notice in the selected row with destructive-preview styling | Explains that no app was removed and the host owns removal; fixture row remains present |
| Route transition | Same rail state rendered on catalog, product, loading, error, and unknown-route surfaces | Account/library state survives re-render without adding a service request |

The public projection boundary is unchanged. The rail never receives or renders private settings, actions, ports, package paths, artifact values, signing values, runtime data, or install/deep-link fields.

Every status/error announcement uses an `aria-live` region. Error details are safe and copyable only when they contain endpoint kind/status, never raw API text.

## Accessibility and Motion

- Use `header`, `nav` where navigation is present, `main`, `form`, a visible label for the text field, an accessible host-picker `button` group, `section`, `article`, `a`, headings, and lists.
- Text and attributes are built with `textContent`/DOM APIs or escaped by a proven `escapeHTML()` invariant. Static class/id names are the only unescaped markup.
- Controls are keyboard operable with logical tab order, Enter/Space activation, visible high-contrast focus, and Escape dismissal for transient filter UI if introduced.
- Search → host logo filter → product link traversal must be usable without a pointer.
- CSS transitions are limited to selection/focus and short surface fades. Loading motion is calm and nonessential.

The library controls use explicit accessible names, visible focus, hover/pressed states, and a restrained destructive-preview state. Reduced motion keeps action feedback as direct state replacement without relying on animation.
- `prefers-reduced-motion: reduce` disables transforms, staggered reveals, and continuous loading motion while preserving direct state replacement, content, focus, and navigation.
- Narrow layouts stack cards/details, keep four preview tiles inside the card, avoid horizontal overflow, and keep controls usable at 390x844.

## Serving Seam

`loadMarketplaceWebAssets()` reads the static HTML/CSS and bundles the browser module once in memory with `Bun.build({ target: "browser" })`; it never writes generated JavaScript to the repository. `createMarketplaceWebHandler()` delegates every `/v1/...` request to the unchanged marketplace handler, serves only known assets and shell routes, sets correct content types, preserves API response status/headers, and returns a safe 404 elsewhere. Injectable assets make tests independent of filesystem and live services.

`dev-fixture.ts` seeds only public-safe fake publishers, two active hosts, published products/components/widgets/releases, one multi-host product, one host-specific product, allowlisted external metadata links, and deliberately unsafe preview path metadata. It includes no private keys, credentials, contact emails, package archives, sibling imports, or generated widget output. `dev-server.ts` uses `MemoryArtifactStore`, deny-all publisher authorization, and `createMarketplaceWebServer()`.

## Files

- `src/domain.ts` — additive public `CatalogComponent.capabilities` type field.
- `src/catalog.ts` — additive capabilities projection; existing filtering and privacy assertion remain unchanged.
- `src/web/catalog.ts` — browser routes, API client, view models, safe rendering, UI states, and interactions.
- `src/web/index.html` — stable app root, title, CSS and browser bundle references.
- `src/web/catalog.css` — semantic tokens, responsive editorial layout, focus, and reduced-motion rules.
- `src/web/server.ts` — in-memory asset loading and injectable web handler/server seam.
- `src/web/dev-fixture.ts` — deterministic public-safe browser fixture.
- `src/web/dev-server.ts` — `bun run web` entry point.
- `src/web/catalog.test.ts` — deterministic route/API/view-model/render/state/handler, tab, card, screenshot, library, and boundary contract tests.
- `package.json` — dependency-free `web` script only.
- `src/index.ts` — additive web server export only if the package boundary consumes it.

## Dependencies

- `../../../STYLES.md` defines semantic tokens, system typography, four-point spacing, motion, accessibility, trusted catalog rules, TiltedCard widget previews, and AccordionGallery category discovery.
- `src/http.ts` public route handler is unchanged and is delegated to, not duplicated.
- `src/domain.ts` public models define the mapping boundary; capabilities are additive only.
- Preserved reference: `../../../../NotchinTosh/features/F4-MArketplace/F04-C-web-marketplace/DOCKS.md` (pattern/requirements only, not runtime).
