# ToshMarketplace Features

This index tracks the feature documentation owned by `ToshMarketplace/`. The repository owns the Bun/TypeScript marketplace service and the long-term public web catalog implementation. The preserved `../NotchinTosh/marketplace/` and its feature docs are read-only behavioral/reference material; they are not runtime dependencies.

## F04 — Marketplace Platform

The marketplace feature was extracted from the historical NotchinTosh F04 tree. ToshMarketplace owns the service and public web slices; host projects retain native clients and runtime installation behavior.

- [`F04-marketplace/DOCKS.md`](./F04-marketplace/DOCKS.md) — marketplace ownership, boundaries, states, and cross-repository map.
- [`F04-marketplace/F04-A-marketplace-core/DOCKS.md`](./F04-marketplace/F04-A-marketplace-core/DOCKS.md) — versioned marketplace domain, compatibility, storage, artifact, and API contracts.
- [`F04-marketplace/F04-B-publishing-system/DOCKS.md`](./F04-marketplace/F04-B-publishing-system/DOCKS.md) — publisher identity, submission, validation, review, release, and dashboard contracts.
- [`F04-marketplace/F04-C-web-marketplace/DOCKS.md`](./F04-marketplace/F04-C-web-marketplace/DOCKS.md) — anonymous public catalog and static product/widget pages.
- [`F04-marketplace/F04-F-trust-review-and-operations/DOCKS.md`](./F04-marketplace/F04-F-trust-review-and-operations/DOCKS.md) — trust gates, moderation, quarantine, takedown, appeals, and audit boundaries.
- [`F04-marketplace/F04-G-open-source-and-community/DOCKS.md`](./F04-marketplace/F04-G-open-source-and-community/DOCKS.md) — source metadata, licenses, attribution, ratings, reviews, and community signals.

### Host-owned F04 documents

- [`NotchinTosh F04-D Swift Marketplace`](../../NotchinTosh/features/F4-MArketplace/F04-D-swift-marketplace/DOCKS.md) — same-window native Marketplace client and host-local app settings.
- [`NotchinTosh F04-E Host Runtime and Installation`](../../NotchinTosh/features/F4-MArketplace/F04-E-host-runtime-and-installation/DOCKS.md) — package verification, capabilities, permissions, installation, runtime, updates, rollback, and widget registration.

The original `../NotchinTosh/features/F4-MArketplace/` documents remain preserved references. This repository does not import the sibling source tree or treat host implementation as a service dependency.

## F05 — Tosh Marketplace Economy

F05 adds the account, subscription, entitlement, engagement, earnings, and deferred withdrawal layer on top of the verified F04 marketplace. The base Tosh host and local Developer Mode remain free; Tosh+ unlocks the ordinary all-marketplace catalog, while Tosh++ adds premium `++` products in a distinct tab.

- [`F05-marketplace-economy/DOCKS.md`](./F05-marketplace-economy/DOCKS.md) — product model, architecture, states, revenue policy, privacy, and cross-repository boundaries.
- [`F05-marketplace-economy/F05-A-tosh-account-and-developer-status/DOCKS.md`](./F05-marketplace-economy/F05-A-tosh-account-and-developer-status/DOCKS.md) — account ownership, free Developer Status, publisher identity, and deferred payout identity.
- [`F05-marketplace-economy/F05-B-publisher-dashboard-and-earnings/DOCKS.md`](./F05-marketplace-economy/F05-B-publisher-dashboard-and-earnings/DOCKS.md) — private publisher workspace, earnings views, statements, and withdrawal entry.
- [`F05-marketplace-economy/F05-C-first-party-player-release/DOCKS.md`](./F05-marketplace-economy/F05-C-first-party-player-release/DOCKS.md) — free first-party Music Player baseline and any-host Developer Mode boundary.
- [`F05-marketplace-economy/F05-D-production-api-storage-and-deployment/DOCKS.md`](./F05-marketplace-economy/F05-D-production-api-storage-and-deployment/DOCKS.md) — production adapters, persistence, webhooks, jobs, secrets, recovery, and retention.
- [`F05-marketplace-economy/F05-E-swift-marketplace-client-and-host-handoff/DOCKS.md`](./F05-marketplace-economy/F05-E-swift-marketplace-client-and-host-handoff/DOCKS.md) — native entitlement, premium-tab, checkout, and publisher web handoff contracts.
- [`F05-marketplace-economy/F05-F-verification-permissions-installation-and-updates/DOCKS.md`](./F05-marketplace-economy/F05-F-verification-permissions-installation-and-updates/DOCKS.md) — entitlement-aware host verification, installation, permissions, update, rollback, and quarantine behavior.
- [`F05-marketplace-economy/F05-G-trust-source-and-appeals/DOCKS.md`](./F05-marketplace-economy/F05-G-trust-source-and-appeals/DOCKS.md) — economic consequences of trust, source/license, moderation, fraud holds, and appeals.
- [`F05-marketplace-economy/F05-H-first-marketplace-release-acceptance/DOCKS.md`](./F05-marketplace-economy/F05-H-first-marketplace-release-acceptance/DOCKS.md) — first ordinary/premium end-to-end integration boundary.
- [`F05-marketplace-economy/F05-I-billing-and-entitlements/DOCKS.md`](./F05-marketplace-economy/F05-I-billing-and-entitlements/DOCKS.md) — web checkout, Stripe Billing webhooks, plan catalog, and entitlement states.
- [`F05-marketplace-economy/F05-J-deferred-withdrawals/DOCKS.md`](./F05-marketplace-economy/F05-J-deferred-withdrawals/DOCKS.md) — internal earnings balances, deferred KYC, Connect onboarding, and on-demand transfers.
- [`F05-marketplace-economy/F05-K-engagement-revenue-ledger/DOCKS.md`](./F05-marketplace-economy/F05-K-engagement-revenue-ledger/DOCKS.md) — qualified usage, favorite boost, net-receipts pools, calculation, and immutable ledger.
- [`F05-marketplace-economy/F05-L-refunds-disputes-tax-and-compliance/DOCKS.md`](./F05-marketplace-economy/F05-L-refunds-disputes-tax-and-compliance/DOCKS.md) — refunds, disputes, reserves, tax, global payout limits, fraud, and legal boundary.
- [`F05-marketplace-economy/F05-M-earnings-statements-and-withdrawal-dashboard/DOCKS.md`](./F05-marketplace-economy/F05-M-earnings-statements-and-withdrawal-dashboard/DOCKS.md) — publisher statements, balance cards, withdrawal UI, accessibility, and safe states.

F05 depends on F04-A/B/C/F/G, the adopted ToshSDK and host contracts, and the Tosh account identity boundary. Stripe is an external billing/Connect adapter; no provider secret or KYC payload belongs in this repository.
