# ToshMarketplace — Shared Web Marketplace

ToshMarketplace is the shared public web and service platform for Tosh products. It provides discovery and publishing contracts while host apps retain control over execution, permissions, installation, and native UI.

## What We Build

- Public web catalog and product pages.
- Host-filtered product and component discovery.
- Publisher accounts, Developer Mode eligibility, and namespace ownership.
- Signed package submission and automated validation.
- Two-reviewer quality/originality review with human escalation.
- Product, host component, widget, release, and artifact records.
- Immutable content-addressed artifact distribution.
- Quarantine, revocation, takedown, appeals, rollback, and audit records.
- Versioned API and SDK client contracts for host apps.
- Additive public component capability declarations for the browser permission explanation boundary.
- Privacy boundary between public metadata, publisher data, and runtime data.
- Tosh+ and Tosh++ subscription, entitlement, and premium `++` marketplace-tab contracts.
- Privacy-preserving engagement attribution, versioned net-receipts pools, publisher earnings, and on-demand withdrawals.

## Repository Migration Boundary

`ToshMarketplace/` owns the marketplace service and public web implementation. The service was extracted from `../NotchinTosh/marketplace/`; that sibling copy remains intact as preserved behavioral/reference material and is never imported by this runtime.

The repository contains the F04-A core service boundary, F04-B publishing boundary, and F04-C anonymous public catalog/detail surface. Host client, runtime installation, and native settings behavior remain owned by host projects and are linked from the F04 feature map.

F04-C owns `src/web/catalog.ts`, the static shell/styles, the injectable serving seam, the fake browser fixture, and deterministic web contracts. It delegates unchanged `/v1` service routes and never executes package code.

## Settings Projection Boundary

The generic app-settings descriptor is root-owned and reference-only: read `../SETTINGS.md` and `../settings/AppSettings.swift` for the language-neutral shape and copy-ready Swift value types. ToshMarketplace must not import, compile, or otherwise depend on the root Swift file. Native hosts copy the shape locally and own settings values, namespacing, persistence, rendering, validation, permissions, authorization, and action execution.

ToshMarketplace public catalog/product projections deliberately omit private app settings and actions, credentials, bridge IDs, ports, package paths, signing fields, runtime values, and raw user data. Public metadata may describe a product and compatible host summary, but a browser route must never expose a host's private settings blueprint or execute a settings action.
The root `ToshHost/` package is a separate native copy-ready reference. It demonstrates how a host may render public catalog data in a same-window Marketplace workspace, but it is not a web dependency and does not authorize package installation. A host copies or adapts the reference locally and retains runtime, settings, permissions, quarantine, rollback, and action ownership.

## F05 Economy Boundary

F05 extends this repository from a free public catalog and publishing service into the Tosh marketplace economy. It owns Tosh account-to-publisher binding, free Developer Status, Tosh+ ordinary all-marketplace entitlement, Tosh++ ordinary-plus-premium entitlement, the visible premium `++` tab, privacy-preserving engagement aggregates, net-receipts pool calculation, publisher earnings ledgers, and on-demand withdrawal state. The base Tosh host and any-supported-host local Developer Mode remain free; KYC and payout setup begin only when a publisher requests withdrawal, subject to provider and legal requirements.

Stripe Billing and Connect are external adapters. This repository stores normalized provider state, immutable financial records, and safe projections; it never stores payment methods, provider secrets, KYC documents, bank details, or raw runtime usage. The host still owns package verification, capabilities, permissions, installation, execution, updates, rollback, and removal.

F05's economy rules live in [`features/F05-marketplace-economy/DOCKS.md`](./features/F05-marketplace-economy/DOCKS.md) and its child documents. The F04 catalog remains public and browseable; subscription entitlement gates installation/use handoff rather than exposing private package or runtime data.

## Marketplace Style Authority

All public web and native Marketplace presentation follows [`STYLES.md`](./STYLES.md). The shared root `../STYLES.md` remains the foundation; this repository extension owns Marketplace typography application, semantic tokens, rail/workspace hierarchy, Apple-like product detail, TiltedCard widget previews, AccordionGallery category discovery, responsive behavior, motion, and accessibility parity. `src/web/catalog.css` and the native client references must implement this contract rather than inventing a second visual system.

Feature documents describe product ownership, data boundaries, and every state. When a feature adds a visible surface, its `DOCKS.md` must link this style extension and record only intentional web/native adaptations. Host shells may keep their own material language, but the embedded Marketplace hierarchy and vocabulary remain shared.



## Architecture

```text
ToshMarketplace
├── `src/web` anonymous catalog/detail shell
│   ├── typed routes, API client, safe view models
│   ├── escaped semantic rendering and responsive styles
│   └── injectable Bun asset/handler seam
├── API
│   ├── public catalog routes
│   ├── authenticated publisher routes
│   └── host installation handoff routes
├── metadata/state service
├── immutable artifact service
└── review/moderation operations
        │
        ▼
Tosh host client
  ├── verifies package again
  ├── asks for host permissions
  ├── installs atomically
  └── runs component inside host boundary
```

ToshHost reference clients consume this public boundary locally; the reference package never imports the web project or executes its service.

The marketplace web service never executes package code. A marketplace approval is not a substitute for host verification or user permission consent.

## States

| Area | Required states and behavior |
|---|---|
| Catalog | Loading, populated, empty, no-hosts, offline, API error/retry, incompatible, unavailable, quarantined |
| Publisher | Signed out, ineligible, Developer Mode enabled, terms missing, active, restricted, suspended, removed |
| Submission | Draft, validating, rejected, under review, needs human review, approved, published, quarantined |
| Release | Draft, published, superseded, revoked, archived |
| Artifact | Missing, digest mismatch, signature failure, immutable, unavailable |
| Host handoff | Not installed, verifying, permission required, installing, installed, update failed, rolled back |
| Billing | Checkout pending, active, trial/offer, payment action required, past due/grace, canceled, expired, refunded, disputed, unavailable, account mismatch |
| Entitlement | Granted, grace-limited, expired, unavailable for host/product, stale, or awaiting verified webhook state |
| Usage and pool | Collecting, capped, held, awaiting receipts, calculating, calculated, closed, adjustment-open, locked |
| Earnings | No earnings, accruing, pending close, reserved, available, withdrawal frozen, paid, adjusted, negative, abandoned |
| Withdrawal | Not requested, country unavailable, onboarding required, verification pending/failed, capability unavailable, transfer/payout pending, paid, retryable failure, held, reversed, canceled |

## Security and Privacy

- Actor identity comes from the account boundary, never request JSON.
- Product and release mutations verify publisher ownership.
- Signing keys and credentials are never logged or exposed in public metadata.
- Runtime user data never enters catalog or publisher metadata.
- Artifacts are content-addressed and immutable.
- Quarantine disables installation while preserving auditable history.
- Host compatibility is checked before enabling installation.
- Public pages must not expose private drafts, package filesystem paths, or review secrets.
- Browser public projection: Capabilities are additive public declarations; browser discards artifacts/signatures/package paths/private publisher fields, uses escaped text and allowlisted external links, and never renders preview paths or deep-link schemes.
- Public catalog projections omit root settings descriptors, settings actions, ports, bridge/runtime identifiers, credentials, package paths, signing fields, and private host values. A future public settings summary requires its own versioned API contract and privacy review.

## Open Extension Policy

The marketplace is intentionally open to product-specific additions. A host may request a new host component type, permission explanation, catalog field, API route, installation handoff, or trust state when its product needs it. The requesting app must provide a real use case, compatibility behavior, privacy/security analysis, and tests. Product-specific capability is valid when declared clearly; it does not need to be forced into a lowest-common-denominator marketplace.

## Files

- `package.json`, `bun.lock`, `tsconfig.json`, `.gitignore` — private Bun/TypeScript service package, locked dependencies, strict compiler settings, generated-file boundary, and dependency-free `web` script.
- `src/` — migrated domain, catalog, storage, validation, publishing, HTTP, PostgreSQL, object-storage, account-authorization, and `src/web` browser/serving modules.
- `src/web/index.html`, `src/web/catalog.css` — accessible browser shell and editorial responsive visual surface.
- `src/web/catalog.test.ts` — 13 deterministic route, API, view-model, rendering, state, handler, and capability-boundary tests.
- `src/marketplace.test.ts` and `src/service-boundaries.test.ts` — original 14 marketplace and 8 service-boundary regression tests.
- `migrations/001_marketplace_entities.sql` — unchanged JSONB marketplace metadata schema and indexes.
- `../SETTINGS.md` and `../settings/AppSettings.swift` — root reference only; not web dependencies and not imported by this project.
- `../ToshHost/DOCKS.md` and `../ToshHost/ECOSYSTEM.md` — native copy/adoption reference; not web dependencies.

## Dependencies

- Root `../STYLES.md` for web visual language.
- Root `../ECOSYSTEM.md` and `../DOCKS.md` for shared ownership.
- `ToshSDK` for package and host compatibility contracts.
- Each host app for installation, permissions, runtime, and rollback behavior.
- Root `../SETTINGS.md` for generic descriptor ownership; this repository must not create a parallel settings model before a versioned public need exists.
- `../ToshHost/` as a host-local reference only; no web-to-Swift package dependency.

The service contracts use deterministic fixtures for local development. PostgreSQL, S3/object storage, Tosh account credentials, CDN, host installation, signed handoff, and deployment remain external integration boundaries owned by their respective adapters or hosts.
