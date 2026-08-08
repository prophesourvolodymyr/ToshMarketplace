# F04-A — Tosh Marketplace Core

F04-A owns the versioned marketplace domain and service boundary used by public discovery, publisher operations, native marketplace clients, and host installation flows. It defines marketplace metadata and trust boundaries without executing package code or taking ownership of host runtime behavior.

## What We Build

- Versioned models for publishers, products, hosts, host components, widgets, releases, compatibility, capabilities, and permissions.
- Public catalog projections for published, non-quarantined products and compatible host context.
- Private publisher and moderation data behind the Tosh account authorization boundary.
- Compatibility evaluation across host ID, package format, host version, SDK version, platform version, manifest validity, release state, and declared capabilities.
- Immutable release and artifact boundaries with digest, signature, and content-addressed storage semantics.
- Versioned HTTP contracts for catalog, host, product, publisher, submission, review, release, and moderation data.
- Storage adapters for metadata/state and immutable object artifacts without coupling domain rules to PostgreSQL, S3, or a specific account provider.

## Ownership and Boundary

`ToshMarketplace/` is the implementation owner for the service, public projections, publisher data, release metadata, and artifact-storage contracts. `../../../../NotchinTosh/marketplace/` and its feature documents are preserved behavioral references only; they are not runtime dependencies.

Host applications own package verification at installation time, permission prompts, capability grants, process isolation, widget rendering, local settings, lifecycle, rollback, and removal. Marketplace approval does not replace host verification or user consent.

The browser and public API must never expose credentials, signing keys, private drafts, package filesystem paths, raw artifact values, runtime user data, private settings, action payloads, bridge IDs, or ports unless a separately versioned public contract explicitly approves a safe projection.

## Architecture

```text
Public browser / native client
            │ versioned API envelopes
            ▼
Marketplace HTTP boundary
  ├── public catalog and host routes
  ├── product and release detail routes
  ├── authenticated publisher routes
  └── review/moderation routes
            │
            ▼
Domain and projection layer
  ├── product / publisher / host / widget / release models
  ├── compatibility evaluation
  ├── publication and quarantine filtering
  ├── privacy-safe public projections
  └── immutable release fingerprints
            │
      ┌─────┴─────────────┐
      ▼                   ▼
Metadata/state store   Artifact store
(PostgreSQL or memory)  (S3-compatible or memory)
```

The service never imports or executes widget code. Host clients download and verify packages independently after receiving an approved, compatible release reference.

## Core Models

### Publisher

An authenticated Tosh account that owns products and releases. The model includes stable publisher ID, unique username, display name, linked identity metadata where applicable, contact/support address, Developer Mode eligibility, and active/restricted/suspended/removed status. Authentication identity and publisher ownership are separate checks.

### Product

A host-independent marketplace listing with stable product ID, publisher ID, name, icon, short description, public preview metadata, supported host IDs, current release references, source URL when declared, license/support/privacy links, and publication status. A product may contain multiple host components and widgets; installation remains host-specific.

### Host

A Tosh application that may install marketplace components. The registry contains stable host ID, bundle ID, display name/icon, supported package format, SDK/platform ranges, marketplace deep-link or download context, capability catalog version, and active/preview/deprecated/retired status.

### Host component

The signed release boundary for one product and one host. It carries product/host identity, package format, bridge or extension identifier, artifact digest, signature record, minimum host and SDK versions, platform range, widget IDs, declared capabilities, release channel, and current release ID.

### Widget

A user-facing component inside a host. It has a stable publisher-scoped ID, product/component relationship, name/icon/description, static preview metadata, supported sizes/states, settings schema reference, actions, capability requests, optional ports, and availability/removal state. Widget placement and per-instance settings remain host-local.

### Release

An immutable version of one host component. It contains release ID, component ID, semantic version, notes, artifact reference, digest, signature, compatibility range, capability/permission diff, review status, publication date, and quarantine/revocation state.

Release states are `draft`, `validating`, `under-review`, `approved`, `published`, `rejected`, `quarantined`, `revoked`, `archived`, and `superseded`.

## Compatibility Rules

A host may offer an installation handoff only when all of these are true:

- Host ID matches the component.
- Package format is supported.
- Host, SDK, and platform versions satisfy the declared ranges.
- Manifest and package metadata are valid.
- Artifact digest and signature verify.
- Release is published and neither quarantined nor revoked.
- Required capabilities are declared and later approved by the host user.

A product may remain publicly discoverable when no component is compatible. The public surface must explain incompatibility or unavailable host context and must not infer compatibility from artifact presence.

## API and Storage Boundary

The API is versioned. Public metadata is cacheable and contains only safe published projections. Private publisher, review, release, moderation, and account data requires authentication and authorization.

Metadata/state storage must support scoped transactions, duplicate detection, immutable published-release rules, and auditable state transitions. Artifact storage must use content-addressed keys, conditional creation, digest validation, completion markers, and no overwrite of a completed bundle.

The service boundary must remain portable across deterministic memory fixtures, PostgreSQL metadata/state, and S3-compatible object storage. External services are configured through the host environment and never through committed credentials.

## Privacy and Security States

| Boundary | Required behavior |
|---|---|
| Public catalog | Shows only active publisher, published product, published release, safe capability, and compatible-host metadata. |
| Private publisher | Exposes only the authenticated publisher's authorized drafts, submissions, reports, and release controls. |
| Validation | Rejects malformed manifests, unsafe paths, unexpected source or credential payloads, digest mismatches, invalid signatures, duplicate IDs, and incompatible packages. |
| Quarantine | Removes installation eligibility while preserving release history and the reason needed for host safety handling. |
| Revocation | Marks the release untrusted and provides a host-consumable safety signal without mutating unrelated products. |
| Artifact | Remains immutable, content-addressed, digest-checked, and unavailable until its completion marker is valid. |
| Host handoff | Provides compatibility context only; host verification, permission, installation, update, rollback, and removal remain outside this service. |

## Files

- `src/domain.ts` — marketplace entities, compatibility values, release states, privacy-safe fingerprints, and public model types.
- `src/catalog.ts` — published catalog filtering, host compatibility projection, product detail, and search behavior.
- `src/storage.ts` — metadata and immutable artifact interfaces plus deterministic memory implementations.
- `src/postgres.ts` — PostgreSQL executor and transaction-aware metadata adapter.
- `src/object-storage.ts` — S3-compatible immutable artifact adapter and completion-marker boundary.
- `src/validation.ts` — safe paths, canonical SHA-256, package digest, manifest, and signature helpers.
- `src/http.ts` — versioned public and authenticated service routes.
- `migrations/001_marketplace_entities.sql` — marketplace metadata/state schema and indexes.
- `src/marketplace.test.ts` — domain, catalog, privacy, API, release, and persistence contracts.
- `src/service-boundaries.test.ts` — deterministic SQL, transaction, artifact, authorization, and adapter contracts.

## Dependencies

- `../../../STYLES.md` — shared visual, accessibility, motion, and trusted-catalog language.
- `../../../ECOSYSTEM.md` and `../../../DOCKS.md` — root ownership, versioning, and cross-project boundaries.
- `../../../ToshSDK` — package, manifest, and host compatibility contracts when versioned and adopted.
- Tosh account authorization — authenticated publisher identity and ownership checks.
- Host clients — verification, permissions, installation, runtime, update, rollback, and quarantine execution.
- `../../../../NotchinTosh/features/F4-MArketplace/F04-A-marketplace-core/DOCKS.md` — preserved behavioral reference only; paths and ownership are adapted here.
