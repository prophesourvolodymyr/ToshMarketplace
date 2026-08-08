# Phase 2 of F04 — Public Web Catalog

## Features Included
- F04-C — Tosh Marketplace Web Platform, public anonymous catalog and product-detail slice only

The publisher dashboard, account flows, reports, signed installation handoff, Swift client, and host runtime remain separate pending work. This phase is complete only when the public catalog slice is built, tested, browser-verified, documented, committed, and pushed.

## Context
`ToshMarketplace/` now owns the independently verified Bun/TypeScript F04-A/F04-B marketplace service. The existing service exposes public catalog endpoints for product search, host filtering, product detail, and host discovery. This phase turns those contracts into a real public web catalog without changing the service behavior or exposing package internals.

## What You Need to Read First
- `DOCKS.md`
- `ECOSYSTEM.md`
- `CYCLES.md`
- `../STYLES.md`
- `../DOCKS.md`
- `../ECOSYSTEM.md`
- `../NotchinTosh/features/F4-MArketplace/DOCKS.md`
- `../NotchinTosh/features/F4-MArketplace/F04-C-web-marketplace/DOCKS.md`
- `package.json`
- `tsconfig.json`
- `src/domain.ts` — public catalog, host, product, component, widget, preview, capability, and compatibility models
- `src/catalog.ts` — `CatalogService.search()`, `getProduct()`, and `listHosts()` behavior
- `src/http.ts` — existing `/v1/catalog/products`, `/v1/products/:id`, and `/v1/hosts` contracts
- `src/index.ts` — existing public export boundary
- `skill://frontend-design`

## What Happened Last Session
The F04-A/F04-B reference service was reconciled against `../NotchinTosh/marketplace/` and required no code rewrite. `ToshMarketplace` is at `57d9f4fc5fb3dbd70c5acf7c70c2e05e8e1686e` and matches `origin/main`; the preserved source is at `0f87b0d73b44b9e0b5075eaf3d7734c2b708d0f2` and matches its `origin/main`. The target frozen install and strict typecheck pass, the focused boundary suite is 8/8, the full target Bun suite is 22/22, the preserved source Bun suite is 22/22, and the NotchinTosh Swift suite is 43/43. The source copy remains intact. Live PostgreSQL, S3/object storage, and Tosh account deployment remain unverified because the deterministic tests use fakes.

## What to Build

### 1. Establish the target feature documentation
- Create or update `features/DOCKS.md` as the target feature index.
- Create `features/F04-marketplace/DOCKS.md` as the target marketplace feature summary.
- Create `features/F04-marketplace/F04-C-web-marketplace/DOCKS.md` for this public catalog slice.
- Keep requirements, architecture, states, interaction behavior, dependencies, and verification evidence in the DOCKS files. Do not add checkbox todos there; actionable progress remains in `CYCLES.md`.
- Link the source F04-C document as the behavioral reference and state that the target implementation is the long-term owner of new web marketplace work.

### 2. Build the anonymous public catalog
- Implement a real browser-rendered public catalog using the existing Bun/TypeScript toolchain and the existing `/v1` contracts.
- Prefer a framework-free, dependency-light HTML/CSS/TypeScript implementation unless the repository provides a stronger existing convention. Do not introduce React, Next, a UI kit, or a runtime dependency merely for convenience. If a dependency is genuinely necessary, explain why, update the lockfile with Bun, and preserve the private package boundary.
- Use same-origin requests to:
  - `GET /v1/catalog/products?q=&hostID=&page=&pageSize=` for search and host filtering.
  - `GET /v1/hosts` for host names, icons, compatibility context, and host download metadata.
  - `GET /v1/products/:id?hostID=` for product detail and host-scoped component display.
- Keep the existing `/v1` response envelope and status behavior unchanged. The browser must consume the service contract rather than duplicate catalog filtering or infer private release state locally.
- Provide a stable catalog route and a product-detail route. Browser refresh on either route must work through the web serving seam.
- Show product name, icon, publisher, short description, tags, widget count, compatible hosts, current public version, and a clear discover/detail action on catalog results.
- Show product detail with publisher identity, static screenshots or safe preview content, widgets, supported sizes, host components, compatibility information, capabilities and permissions, current version, release notes, source repository, license, support, and privacy links when present.
- Let a selected host remain visible in the page state and URL/query state. A component for another host may be shown as ecosystem context, but it must not appear installable for the selected host.
- Do not expose artifact URLs, package filesystem paths, signing material, private review data, unpublished metadata, contact email addresses, or runtime user data.
- Treat `WidgetPreview.path` as untrusted metadata. Never place an arbitrary package path directly into an image `src`. Render only a validated public asset URL or a safe non-image state with useful alternative text. Do not create a fake artifact CDN or claim that local package paths are public assets.
- Do not fabricate an unsigned installation deep link. The signed, host-bound installation payload and host-client handoff are out of scope until their service contract exists. If the page needs to explain installation, show the target host and a truthful unavailable/host-app handoff state rather than exposing a package URL or presenting a non-functional CTA as complete.

### 3. Implement every required public state
- Loading: stable skeletons for catalog cards, host filters, and product detail; no stale install action while required metadata is loading.
- Populated: complete public metadata with clear hierarchy and compatibility context.
- Empty search: explain that no matching products were found and provide reset controls for text and host filters.
- No hosts: explain that host compatibility data is unavailable and avoid implying universal compatibility.
- Product unavailable or not found: readable state with a safe route back to the catalog; no private error details.
- API error: specific retry action and preserved search/detail context; never render a blank page.
- Offline or failed network request: distinguish cached public metadata, if implemented, from actions that require the network; do not enable installation or account actions offline.
- Incompatible selected host: explain the incompatibility and show only valid alternative host/download context.
- Reduced motion: essential information and navigation work without animation; use direct state changes or short fades.

### 4. Apply the Tosh visual and interaction language
- Follow `../STYLES.md`: semantic color tokens, system web font stack unless an intentional documented extension is approved, readable line lengths, four-point spacing grid, restrained depth, and trusted-catalog hierarchy.
- Choose one clear visual direction for the catalog and execute it consistently. Avoid generic dashboard cards, ad-network styling, purple-gradient defaults, and decorative motion without meaning.
- Product previews lead; publisher, compatibility, permission, release, source, and license metadata support the decision.
- Use responsive intrinsic layout: multi-column browsing on desktop, single-column cards and usable stacked detail sections on narrow windows. Do not hardcode one viewport size.
- Support mouse, trackpad, keyboard, visible focus, logical tab order, Enter/Space activation, usable Escape behavior for transient controls, and screen-reader labels.
- Pair compatibility and trust colors with text or iconography; color must not be the sole state signal.
- Keep primary navigation and the current host/search context stable when results update or the user returns from a detail route.
- If a disposable visual mockup would resolve a material ambiguity, create it in `junk/` and transfer the accepted decisions into DOCKS. Do not substitute a mockup for working code.

### 5. Add a testable serving and API seam
- Preserve `createMarketplaceHandler()` and all existing service exports and signatures. Add only an additive web-serving seam if needed to serve the browser assets and forward same-origin `/v1` requests.
- The web seam must be injectable in tests: use the existing fake-backed service boundary rather than requiring live PostgreSQL, S3, or Tosh account credentials.
- Keep browser assets separate from service metadata and package artifacts. Do not embed private keys, credentials, generated package output, or runtime data in fixtures.
- Keep the target independently runnable from `ToshMarketplace/`; do not import, read, or serve files from `../NotchinTosh/marketplace/` or any sibling widget build directory.

### 6. Verify the complete slice
- Add deterministic tests for API/view-model integration, route selection, host filtering, public metadata rendering, preview-path safety, loading/empty/error behavior, incompatible-host behavior, and preservation of the existing `/v1` envelope.
- Add a browser smoke path that launches the target web surface with fake-backed catalog data and exercises:
  1. desktop anonymous browse;
  2. text search;
  3. host filter selection;
  4. product detail navigation and refresh;
  5. an empty result;
  6. an API/error state and retry;
  7. a narrow viewport;
  8. keyboard focus/navigation; and
  9. reduced-motion behavior or the equivalent CSS/media-query fallback.
- Confirm the DOM never contains a package filesystem path, artifact download URL, signing key, private publisher field, or raw runtime data.
- Record viewport, browser, exact interaction steps, and observed result in the target F04-C DOCKS verification table. Capture screenshots when visual evidence is useful.

## Non-Goals
- Publisher dashboard, publisher account management, Developer Mode, upload forms, release editing, review reports, quarantine operations, appeals, or moderation UI.
- New account authentication or authorization behavior.
- Signed installation deep-link generation, host-app installation, package download, package verification, permissions, rollback, or Swift client integration.
- Live PostgreSQL, S3/object storage, Tosh account, CDN, or deployment configuration.
- Redesigning the existing marketplace domain, catalog, publishing, validation, storage, authorization, or migration contracts.
- Treating a fake fixture, unsigned link, package path, or placeholder button as a completed production integration.

## Files to Create/Modify
- create: `features/DOCKS.md`
- create: `features/F04-marketplace/DOCKS.md`
- create: `features/F04-marketplace/F04-C-web-marketplace/DOCKS.md`
- create: `src/web/` — browser application, typed API/view-model code, styles, static assets, and the smallest serving seam required by the implementation
- create: `src/web/catalog.test.ts` or the equivalent deterministic web contract tests
- modify: `package.json` only for justified web scripts or dependencies
- modify: `bun.lock` only if dependencies genuinely change
- modify: `src/index.ts` only for an additive public web export that is actually consumed
- modify: `DOCKS.md` with the implemented boundary and evidence
- modify: `CYCLES.md` with evidence-backed completion of the anonymous catalog/static product-page task only

Do not modify `../NotchinTosh/marketplace/` or unrelated root/app work. Do not mark the overall F04 feature, publisher operations, web install handoff, Swift client, or host runtime complete.

## Verification
- `bun install --frozen-lockfile` succeeds from `ToshMarketplace/` when package files are present or changed.
- `bun run typecheck` succeeds with strict settings.
- Focused web tests pass with zero failures; record the exact count.
- Existing `bun test` passes with zero failures; record the new exact total and confirm the pre-existing service contracts remain covered.
- The browser smoke flow passes in desktop and narrow viewports with the exact observed states recorded in DOCKS.
- Anonymous browsing does not require an account.
- Search and host filtering use the actual `/v1` API contract.
- Product detail renders only public catalog data and does not expose package paths, artifact URLs, signing keys, private review data, or runtime data.
- Incompatible hosts are visibly non-installable; no unsigned or fake deep link is presented as a working install flow.
- Keyboard, focus, reduced-motion, loading, empty, error, offline, and unavailable states are verified.
- No target runtime/config/test path references `../NotchinTosh`, sibling widgets, credentials, `.env` files, generated output, package archives, or runtime user data.
- Live PostgreSQL, object storage, Tosh account, and deployment behavior remains explicitly unverified unless real external evidence is actually available.

## Agent Rules (Mandatory — DO NOT SKIP)
1. **NO SUB-AGENTS:** Do not spawn sub-agents. Do all work yourself in this session.
2. **COMMIT AFTER DONE:** Commit the completed public catalog slice in `ToshMarketplace` with a clear message after verification.
3. **PUSH AFTER COMMIT:** Push the changed target repository to `origin/main` after verification.
4. **UPDATE CYCLES.md:** Mark only the anonymous catalog/static product-page task complete, and only after browser evidence is recorded in DOCKS.
5. **NO IDE TODO SYSTEMS:** Do not create IDE-specific task files.
6. **COMPLETE THE WHOLE SLICE:** Build, test, browser-verify, fix failures, document evidence, commit, and push. Do not hand off only testing or documentation.
7. **PRESERVE THE SERVICE CONTRACT:** Do not change existing `/v1` response envelopes, authorization semantics, validation/signing behavior, immutable storage behavior, or public service signatures.
8. **PRESERVE SECURITY BOUNDARIES:** Never expose credentials, signing keys, raw package paths, artifact URLs, private metadata, or runtime data. Never trust client-supplied actor identity.
9. **NO PRODUCTION CLAIM WITHOUT EVIDENCE:** Fake-backed tests prove adapter contracts only. Do not claim live database, object-storage, account, CDN, or deployment behavior without exercising it.
10. **NO GENERIC UI SHORTCUTS:** Follow the shared Tosh style rules and make the catalog feel like a trusted product surface, not a generic dashboard or ad network.

## When You Finish
Report:
- Public catalog and product-detail files created or modified.
- Existing service/API contracts preserved.
- Focused and full test commands with exact counts.
- Browser, viewport, and interaction evidence for desktop, narrow, keyboard, reduced-motion, empty, and error states.
- DOCKS and CYCLES updates.
- Commit hash and pushed branch for `ToshMarketplace`.
- Any live integrations that remain unverified.

## Scope Decision Before Finish
- Completed: anonymous public catalog, host filtering, public product detail, responsive/accessibility states, deterministic tests, browser evidence, documentation, commit, and push.
- Remaining: publisher dashboard and account flows, signed installation handoff, Swift marketplace client, host installation/runtime, trust operations, and live deployment.
- Next-scope estimate: create another prompt only for the next substantial publisher-operations or signed host-handoff slice after this phase is verified.
- Decision: no next prompt for minor catalog cleanup; generate one only for the next substantial independent marketplace slice.
