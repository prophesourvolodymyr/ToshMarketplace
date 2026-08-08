# F04 — Tosh Marketplace Platform

F04 is the shared marketplace platform for Tosh products. It separates public discovery from private publisher operations and from host-owned installation, permissions, verification, and runtime execution.

## What We Build

- Public versioned catalog routes for published products, hosts, components, widgets, capabilities, release notes, and safe trust metadata.
- Anonymous web catalog and static product/widget detail pages owned by `ToshMarketplace/`.
- Publisher identity, product/component/widget/release records, submission validation, review, quarantine, revocation, and immutable artifact boundaries.
- Private publisher routes protected by the account authorization boundary.
- Host-specific compatibility context and, in a later slice, authenticated installation handoff.
- Versioned service contracts consumed by host clients without executing package code in the marketplace.

The public web slice does not implement publisher authentication, package download, signed handoff, host installation, runtime execution, live deployment, PostgreSQL/S3 operations, or Swift clients.

## Architecture

```text
anonymous browser
  ├── same-origin /catalog and /products/:id shell
  ├── GET /v1/catalog/products
  ├── GET /v1/hosts
  └── GET /v1/products/:id[?hostID=]
          │
          ▼
ToshMarketplace service
  ├── CatalogService — public projection and publication filtering
  ├── PublishingService — private submission/review/quarantine lifecycle
  ├── storage boundary — memory, PostgreSQL, file/S3 implementations
  └── host-owned installation boundary — consumed by host clients
```

`ToshMarketplace/` is the long-term owner. `../NotchinTosh/marketplace/` is preserved reference code and is never imported by the target runtime.

## Boundaries and Privacy

- Public catalog output contains only active-publisher, published-product, published-release metadata and declared capabilities.
- The service may retain artifact/signature fields in the existing `/v1` compatibility envelope. Browser view models must discard artifact paths, digests, signatures, public keys, contact email, review/submission data, settings/actions/ports, and runtime data before rendering.
- Host compatibility is described from server-returned host IDs and host-scoped components. The browser never derives installability from artifact presence.
- A compatible host is informative in this phase. No package URL, installation button, deep link, or signed handoff is exposed.
- Preview paths are untrusted metadata. Without a public asset endpoint they are rendered as safe fallback text/icon context, never as an image or CSS URL.
- External `http:` and `https:` links are allowed only for documented source, license, support, privacy, and host download contexts. Other schemes are rejected.

## Visual Style Contract

All F04 web and native Marketplace surfaces follow [`../../STYLES.md`](../../STYLES.md). F04 feature documents own product behavior, data boundaries, trust states, and host ownership; the style extension owns the shared system font, semantic palette, spacing, rail/workspace hierarchy, Apple-like product detail, six-size widget preview interaction, five-panel category accordion, reduced-motion behavior, and accessibility parity. Platform-specific material adaptations belong in the host document and must preserve the same hierarchy and vocabulary.


## Current Feature Scope

### F04-A — Marketplace Core

The independent Bun/TypeScript service owns versioned marketplace entities, public catalog projections, compatibility rules, storage contracts, immutable artifacts, and privacy-safe API boundaries. See [`F04-A-marketplace-core/DOCKS.md`](./F04-A-marketplace-core/DOCKS.md).

### F04-B — Publishing System

The service owns publisher identity binding, submission validation, signing, reviewer orchestration, release lifecycle, publisher operations, and authorization boundaries. See [`F04-B-publishing-system/DOCKS.md`](./F04-B-publishing-system/DOCKS.md).

### F04-C — Public Web Catalog

F04-C adds the framework-free browser module, typed route/API/view-model boundary, accessible editorial catalog/detail surface with a visible-name-free logo-only multi-host selector, same-origin shell handler, and deterministic fake fixture. See [`F04-C-web-marketplace/DOCKS.md`](./F04-C-web-marketplace/DOCKS.md).

### F04-F — Trust, Review, and Operations

The service owns automated trust gates, reviewer policy, human escalation, reports, moderation, quarantine, takedown, appeals, rollback signals, and operational audit boundaries. See [`F04-F-trust-review-and-operations/DOCKS.md`](./F04-F-trust-review-and-operations/DOCKS.md).

### F04-G — Open Source and Community

The service owns source and license metadata, attribution, controlled ratings, limited reviews, community projections, and the separation between ordinary feedback and urgent safety reports. See [`F04-G-open-source-and-community/DOCKS.md`](./F04-G-open-source-and-community/DOCKS.md).

## Cross-Repository F04 Areas

- [`F04-D Swift Marketplace`](../../../NotchinTosh/features/F4-MArketplace/F04-D-swift-marketplace/DOCKS.md) — host-local native Marketplace client, Settings workspace, account/library preview, app settings renderer, and host-owned navigation.
- [`F04-E Host Runtime and Installation`](../../../NotchinTosh/features/F4-MArketplace/F04-E-host-runtime-and-installation/DOCKS.md) — host package verification, capabilities, permissions, installation, process lifecycle, renderer, updates, rollback, and widget registration.

ToshMarketplace publishes service and public-web contracts. Host projects consume those contracts and retain control of execution, permissions, installation, runtime data, local settings, and removal.

## States

| Boundary | States and behavior |
|---|---|
| Catalog service | Published results, empty results, host-filtered results, unavailable product, quarantined/revoked release excluded |
| Browser catalog | Loading skeleton, ready results, empty/reset, no-hosts context, API error with retry, offline-unavailable |
| Browser detail | Loading skeleton, ready detail, selected-host compatible context, incompatible/unavailable host context, product not found, API error with retry, offline-unavailable |
| Publisher service | Private authorization, validation, review, approved/published, quarantined/revoked lifecycle |
| Host handoff | Signed handoff, host download, verification, permissions, installation, update, rollback, and quarantine are host-owned contracts. |

## Dependencies

- `../../STYLES.md` — shared web visual language, typography, spacing, motion, accessibility, and trusted-catalog rules.
- `../../src/domain.ts`, `../../src/catalog.ts`, `../../src/http.ts` — public service contracts.
- `../../../NotchinTosh/features/F4-MArketplace/` — preserved behavioral/reference documentation only.
- `../../ToshSDK` and each host app — package, compatibility, installation, permission, and runtime contracts.

The service and browser boundaries remain deterministic and portable across local fixtures and external adapters. Host handoff, live PostgreSQL, object storage, Tosh account, CDN, and deployment behavior are separate integration boundaries.
