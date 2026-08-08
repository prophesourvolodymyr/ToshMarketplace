# ECOSYSTEM.md — ToshMarketplace

## Identity

ToshMarketplace is the shared web and service platform for discovering, publishing, reviewing, and distributing compatible Tosh products and host components. It is not a host app and it never executes widget code.

## Ecosystem Position

```text
ToshSDK ───────────────┐
                       ├── ToshMarketplace contracts/service
Tosh host projects ────┘              │
                                      ├── public web catalog
                                      ├── publisher portal
                                      ├── review/moderation
                                      └── artifact distribution
                                                │
                                                ▼
                                     host-specific installation clients
```

## Owns

- Product, publisher, host component, widget, release, and artifact metadata.
- Public catalog and product discovery, including persistent tab navigation, safe ratings/screenshots, and preview-only browser actions.
- Publisher authentication boundary and submission workflow.
- Package validation, signing records, review, moderation, quarantine, and audit history.
- Immutable artifact storage boundary and versioned marketplace API.
- Public product projections deliberately omit private host settings, settings actions, credentials, package paths, bridge IDs, ports, signing fields, and runtime values.
- Marketplace client contracts used by host apps.

## Does Not Own

- Host windows or native app layout.
- Runtime execution of marketplace packages.
- Host-specific permission prompts or process isolation.
- Private app source code.
- Runtime user data or host credentials.
- The generic app-settings descriptor is root-owned in `../SETTINGS.md` and `../settings/AppSettings.swift`; those files are reference-only and are not web dependencies.
- Host apps copy the generic shape locally and remain responsible for values, persistence, rendering, validation, authorization, permissions, and action execution.
- The root `ToshHost` native reference package; it is a separate copy-ready client pattern, not a web dependency or installation authority.

## Open Contribution Rule

Every Tosh app may add marketplace-specific capability:

- Publish a product and host component for the app.
- Add host compatibility metadata.
- Propose a catalog, submission, installation, or release API.
- Add app-specific permissions or trust metadata when the host can enforce them.
- Add web product-detail fields required by a real product.

An app may first implement a private product flow, then propose a reusable marketplace contract here. Marketplace openness does not mean accepting unsafe packages: every addition still needs ownership, compatibility, privacy, security, moderation, and migration evidence.

## Current State

`ToshMarketplace` owns the migrated and independently verified F04-A/F04-B marketplace service and F04-C public browser catalog. The web slice is verified with strict typecheck, 35 deterministic tests, and live Chrome desktop/narrow checks for tab navigation, ratings, four screenshot slots, safe View/preview-only Install actions, host filtering, library previews, and failure states. New marketplace service/web work belongs here. `../NotchinTosh/marketplace/` remains intact as the preserved verified reference copy, while NotchinTosh owns its host runtime, native Swift client, local settings values, and installation integration. Live PostgreSQL, S3/object storage, Tosh account deployment, package installation, and host handoff remain unverified.
F05 is documented as the planned economy layer: free any-host Developer Mode, Tosh+ / Tosh++ entitlements, premium `++` catalog separation, privacy-preserving engagement allocation, publisher earnings, and deferred on-demand Connect withdrawals. F05 is not implemented by this documentation update; its external account, Stripe, tax, storage, deployment, and legal boundaries remain explicit prerequisites.

The root settings reference is not a marketplace runtime dependency. If public settings metadata is ever needed, it must be a separately versioned, privacy-reviewed API projection that discards private settings and actions by default; host apps copy the shape locally and own all settings behavior.
The root `ToshHost/` package is a separately buildable native reference. It may consume public catalog contracts after a host copies it locally, but it never imports this web project, executes package code, or replaces host-owned permissions, installation, quarantine, rollback, or runtime behavior.

## Related Documents

- `../ECOSYSTEM.md`
- `../DOCKS.md`
- `../STYLES.md`
- `../SETTINGS.md` — root generic settings contract and ownership boundary.
- `../settings/AppSettings.swift` — copy-ready native reference; do not import it into the web project.
- `../ToshHost/ECOSYSTEM.md` and `../ToshHost/DOCKS.md` — native copy/adoption reference; outside the web dependency graph.
- `DOCKS.md`
- `AGENTS.md`
- `CYCLES.md`