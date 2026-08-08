# F05 — Tosh Marketplace Economy

F05 turns the verified F04 marketplace into a complete Tosh product surface. It adds Tosh account ownership, free Developer Status, Tosh+ and Tosh++ consumer entitlements, publisher earnings, privacy-preserving engagement attribution, deferred Stripe Connect withdrawals, and the operational rules required to run the economy globally.

F05 does not replace F04 publication validation, release trust, host installation, package verification, or host runtime ownership. It connects those existing boundaries to account, subscription, entitlement, attribution, and withdrawal contracts.

## What We Build

- A free base Tosh product and Developer Status that let an authenticated account develop and submit widgets for any supported Tosh host without requiring a paid subscription or payout KYC.
- A Tosh+ subscription that unlocks all ordinary marketplace products and a Tosh++ subscription that includes the ordinary catalog plus premium `++` products.
- A distinct `++` marketplace tab on every marketplace surface that can display premium products without mixing their identity into the ordinary catalog.
- Web-based Stripe Billing checkout and account billing management with webhook-driven entitlement state.
- A tier-specific, net-receipts revenue pool allocated by privacy-preserving qualified engagement with a capped user-selected favorite-app boost.
- A Tosh-owned earnings ledger that can accrue publisher balances before payout onboarding.
- On-demand developer withdrawals. No automatic monthly transfers are made; monthly periods still close for accounting and statements.
- Stripe Connect hosted onboarding at the moment a developer requests withdrawal, including country-specific identity, tax, business, bank, and capability requirements.
- Global public catalog and publishing availability subject to account, policy, sanctions, service, and package rules, with withdrawals gated by supported country and Stripe capability availability.
- Refund, dispute, reserve, negative-balance, tax, fraud, adjustment, appeal, and audit behavior for the marketplace economy.
- Publisher earnings statements and a web withdrawal surface that explain the calculation without exposing private customer activity or Stripe credentials.

## Product Decisions

### Free development and open publishing

The base Tosh app is free. The first-party Music Player is the default host experience, but Developer Mode can target any supported Tosh host app whose package and capability contracts are released. Local development is not an entitlement and does not require an account, subscription, KYC, or marketplace approval.

Public publishing requires an authenticated Tosh account and Developer Status enabled in account settings. Developer Status is intentionally easy to enable and does not require KYC. It does not bypass package validation, signing, source/license metadata, capability declarations, trust review, rate limits, moderation, or host permissions. An account can publish without a subscription and can accrue eligible earnings without completing payout onboarding.

“Everyone can post” means that every eligible account may create and submit products under the same publication rules. It does not mean that drafts, invalid packages, copied work, unsafe releases, quarantined products, or revoked releases become public or earn money.

### Subscription catalog

Tosh+ is the ordinary all-marketplace subscription. Tosh++ is the premium subscription: it includes the ordinary catalog and adds premium `++` products. Premium products have their own visible `++` tab across marketplace surfaces, while ordinary products remain discoverable in the ordinary catalog. Exact Tosh++ pricing, trials, discounts, currency presentation, and upgrade offers are product-catalog configuration; they are not hardcoded into service logic.

A Tosh++ subscriber can use an ordinary product or a premium product. Qualified use is attributed to the plan that granted the entitlement. A product can therefore receive allocations from the Tosh+ pool and the Tosh++ pool when eligible subscribers use it, but a premium product never receives allocations from a plan that cannot use it.

### Revenue policy

F05 does not use a fixed `$6` promise. Each tier publishes a pool rate against net distributable receipts. The rate and its effective date are versioned configuration and appear in publisher statements.

```text
net distributable receipts
  = successfully collected customer receipts
    - applicable customer taxes collected by the platform
    - payment-processing and platform payment costs
    - refunds, credits, and chargeback losses
    - subscription discounts and prorations

plan pool
  = net distributable receipts × the published plan pool rate

app allocation
  = app qualified units ÷ all eligible units in that plan period × plan pool
```

A reserve affects when an allocation becomes withdrawable, not the published calculation basis, unless an actual refund, dispute, fraud correction, or other ledger adjustment occurs. Tosh may later subsidize a minimum reference amount in a named region, but any subsidy is an explicit platform cost and never silently changes the ledger formula.

### Engagement and favorite-app boost

A qualified unit represents privacy-preserving, server-accepted evidence that an entitled subscriber meaningfully used a published app during a billing period. A launch alone, an impression, an install, or unbounded active minutes is not sufficient. Units are capped per subscriber, app, release, and period.

A subscriber may choose one primary/favorite app. The favorite contributes a capped bonus weight to that subscriber’s qualified units. The favorite bonus never sends the entire subscriber pool to one app, cannot be changed without the documented period rule, and is ignored when the selected app is not eligible for that subscriber’s plan. If the subscriber uses only one eligible app, that app can still receive the entire share of the subscriber’s units through ordinary attribution.

The ledger stores aggregate counters and calculation inputs, not raw widget content, credentials, host runtime payloads, or an indefinite event stream. A privacy-safe usage indicator may be shown publicly only when it cannot identify a user or reveal private activity.

### Deferred withdrawals

Publisher earnings are first recorded in Tosh’s internal ledger. Before a developer requests withdrawal, the balance is an earnings claim with states such as accruing, pending close, reserved, or available; it is not represented as an already-paid bank balance and is not transferred to an unverified connected account.

A developer can request any available balance. There is no Tosh payout threshold, although provider- or currency-level transfer constraints and fees may apply. The request starts hosted Stripe Connect onboarding. KYC, tax, business, bank, and capability requirements are collected only when Stripe requires them for the withdrawal flow or for a connected-account capability.

The platform does not run automatic monthly payouts. It closes monthly calculation periods, produces statements, and keeps balances available for on-demand withdrawal. A withdrawal can be held, rejected, reversed, or adjusted without losing the immutable calculation history.

Global catalog access does not guarantee global withdrawals. The platform exposes country and currency availability before a withdrawal request, blocks unsupported payout destinations, and retains a clear remediation state rather than promising an impossible transfer.

## Architecture

```text
free Tosh host / supported Tosh hosts
             │ local Developer Mode and host contracts
             ▼
      Tosh account identity
       ├── Developer Status
       ├── consumer entitlements
       └── publisher ownership
             │
             ├── web Stripe Checkout / Billing webhooks
             │             ▼
             │       Entitlement service
             │             │
             │             └── host/client access checks
             │
             ├── published F04 products and releases
             │             ▼
             │       qualified aggregate usage
             │             │
             │             ▼
             │       monthly pool calculator
             │             │
             │             ▼
             │       immutable earnings ledger
             │             │
             │             └── statements and available balance
             │
             └── withdrawal request
                           ▼
                 Stripe Connect hosted onboarding
                           │
                           ▼
                    verified transfer / payout
```

`ToshMarketplace/` owns the account-to-publisher binding, entitlement projections, usage aggregation contract, pool calculation, earnings ledger, withdrawal state, and public/private API projections. Stripe owns payment processing, connected-account verification, external payout rails, and provider webhooks. The host owns local installation, permission prompts, package verification, runtime execution, local settings, updates, rollback, and removal.

The service must use adapters for account identity, Stripe Billing, Stripe Connect, metadata storage, immutable artifacts, and deployment. Deterministic memory fixtures remain the local development boundary. Production adapters must be configured through the environment and must never place credentials in source, fixtures, browser bundles, or logs.

## States

| Boundary | States and behavior |
|---|---|
| Account | Signed out, signed in, restricted, suspended, removed. Account ownership is separate from publisher and payout identity. |
| Developer Status | Off, enabling, enabled, restricted, suspended, disabled by account owner. Disabling blocks new submissions but does not silently unpublish an existing release. Trust or moderation can independently restrict publishing. |
| Subscription | Unconfigured, checkout pending, active, trial/configured offer, past due, grace, canceled-at-period-end, expired, refunded, disputed, unavailable in region. Entitlements come from verified billing state, not a return URL. |
| Entitlement | Granted for the active paid period, grace-limited, revoked after policy-defined expiry, or unavailable for the selected host/product. Existing installed components remain host-owned; marketplace access and new handoff checks follow the entitlement contract. |
| Product eligibility | Draft, validating, under review, published and eligible, quarantined, revoked, archived, or superseded. Only eligible published releases participate in new usage attribution. |
| Usage aggregate | Not started, collecting, accepted, capped, rejected as duplicate/invalid, held for review, closed, or purged after the retention period. |
| Pool period | Open, awaiting billing settlement, calculated, adjustment-open, closed, or locked. Closed periods are immutable; later corrections append adjustments. |
| Earnings balance | No earnings, accruing, pending period close, reserved, available to withdraw, withdrawal frozen, paid, adjusted, negative adjustment, or abandoned after account restriction. |
| Withdrawal | Not requested, country unavailable, onboarding required, onboarding pending, verification failed, payout capability unavailable, transfer pending, paid, failed and retryable, held for review, reversed, or canceled. |
| Marketplace surface | Loading, ready, empty, unavailable, entitlement-locked, signed out, account-required, API error, offline, and reduced-motion states. Public discovery remains readable when account or billing state is unavailable; gated actions explain the exact requirement. |

## Revenue Invariants

- A customer invoice is processed at most once for entitlement and pool purposes, using the provider event ID and an idempotency key.
- A subscription period belongs to exactly one plan and one account at calculation time; upgrades, downgrades, prorations, and cancellations create explicit period segments.
- A premium product is never allocated money from a plan that cannot use it.
- Every allocated unit references an entitled account-period, an eligible product/release, a plan, and a calculation-policy version.
- The sum of app allocations plus documented unallocated/adjustment amounts equals the plan pool for a closed period.
- Re-running a calculation produces the same result for the same immutable inputs.
- A refund, chargeback, fraud finding, or moderation decision appends a signed adjustment; it never edits a closed allocation line.
- No withdrawal can exceed the developer’s available ledger balance or transfer an amount not backed by a completed ledger entry.
- No browser client receives Stripe secret keys, KYC documents, bank details, raw payment methods, raw usage events, or private review evidence.
- Public catalog availability, host compatibility, entitlement, publisher status, and payout capability are separate predicates. One cannot be inferred from another.

## User and Publisher Flows

### Free developer flow

1. A person installs or runs the free Tosh host.
2. They use Developer Mode to build a widget against any supported host contract.
3. They may keep the package local without an account.
4. To publish, they sign in, enable Developer Status in settings, accept publisher terms, create a publisher profile, and submit a signed package.
5. F04 validation and trust review determine whether the release becomes public.
6. The account may accrue eligible earnings after entitled subscribers use the published release.

### Consumer subscription flow

1. A person signs into Tosh on the web.
2. They choose Tosh+ or Tosh++ in the hosted checkout flow.
3. Verified Stripe Billing events update the Tosh entitlement record.
4. The web and native clients render ordinary and premium tabs from the entitlement projection.
5. The host receives only the minimum entitlement and compatibility context needed for installation and access decisions.
6. Canceled, failed, refunded, or expired billing states follow the documented grace and access rules without silently deleting host-owned installations.

### Publisher withdrawal flow

1. The publisher opens Earnings and selects an available balance.
2. Tosh shows the period statements, adjustments, country/currency availability, and the amount that will be requested.
3. Tosh freezes the request and creates or links the provider connected account.
4. A single-use hosted onboarding link collects only the requirements Stripe currently needs.
5. Tosh consumes provider webhook updates and shows pending, failed, or ready verification states.
6. Once payout capability is enabled, Tosh creates an idempotent transfer and records provider identifiers.
7. A successful transfer becomes paid. A provider failure leaves the ledger intact and exposes retry or support behavior.
8. Later refunds or disputes create an adjustment against future balances or the platform reserve according to publisher terms.

## Animation and Interaction Rules

F05 surfaces follow [`../../STYLES.md`](../../STYLES.md) and the shared Tosh system: system font stack, semantic tokens, four-point spacing, Apple-like product/detail hierarchy, restrained glass/material surfaces, visible focus, and no decorative gradients behind status or financial meaning. Editorial hero and category artwork may use controlled gradients only when contrast remains readable.

- Subscription and Developer Status toggles use a short, interruptible state transition; the control remains usable while the request is pending.
- Earnings summaries reveal detail by direct state replacement or a short opacity/height transition; reduced motion removes transforms and stagger while preserving the same content.
- Withdrawal onboarding opens an external browser flow or a clearly marked web route. It never simulates identity verification inside a decorative modal.
- Pending, failed, held, and paid states use text, icons, and labels in addition to color. Status changes announce through an accessible live region.
- Favorite-app selection uses a visible selected state, keyboard operation, and an explanation of when the choice takes effect. Pointer hover never silently changes the accounting selection if a click or explicit activation is required.
- Loading states use stable skeletons. A reconnect or retry never resets a selected tab, search query, plan, favorite, or withdrawal amount without an explicit user action.
- `prefers-reduced-motion: reduce` disables panel movement, tilt, stagger, and continuous loading motion while keeping focus, selection, progress, and error state legible.

## Dependencies

- `F04-A` — marketplace domain, public/private projections, release, compatibility, and storage boundaries.
- `F04-B` — publisher identity, Developer Mode publishing boundary, validation, signing, submission, and release lifecycle.
- `F04-C` — public web catalog, product detail, plan tabs, account rail, and browser visual language.
- `F04-F` — trust review, moderation, quarantine, revocation, appeals, and audit records.
- `F04-G` — source/license metadata, attribution, ratings, reviews, and community projections.
- `../../STYLES.md` — shared Marketplace web/native typography, semantic tokens, product/detail hierarchy, widget preview and category motion, accessibility, and status language.
- `../ECOSYSTEM.md` and `../DOCKS.md` — root ownership and cross-repository boundaries.
- Tosh account identity provider — authenticated account identity and account status.
- ToshSDK and every supported host app — package, capability, entitlement, installation, and runtime contracts.
- Stripe Billing and Stripe Connect — external payment, webhook, verification, transfer, and payout adapters; provider behavior is never copied into browser code.

## Reference

- `features/F04-marketplace/` — local F04 service and public-web contracts; direct dependency for publication and catalog behavior.
- `../NotchinTosh/features/F4-MArketplace/` — preserved host/client behavioral reference only; never imported by this service.
- `../ToshSDK/` — package and host contract reference when versioned and adopted.
- Stripe official documentation linked from F05-I through F05-L — provider constraints and integration reference, not a replacement for legal, tax, or payment counsel.

## Files

- `F05-A-tosh-account-and-developer-status/DOCKS.md` — account ownership and free Developer Status.
- `F05-B-publisher-dashboard-and-earnings/DOCKS.md` — publisher operations, earnings views, and account settings surface.
- `F05-C-first-party-player-release/DOCKS.md` — free first-party host/player baseline and no-special-bypass release behavior.
- `F05-D-production-api-storage-and-deployment/DOCKS.md` — external adapters, persistence, jobs, secrets, and recovery boundaries.
- `F05-E-swift-marketplace-client-and-host-handoff/DOCKS.md` — native client entitlement and withdrawal handoff contract.
- `F05-F-verification-permissions-installation-and-updates/DOCKS.md` — host-owned installation and entitlement-aware handoff behavior.
- `F05-G-trust-source-and-appeals/DOCKS.md` — economic consequences of trust, source, moderation, and release decisions.
- `F05-H-first-marketplace-release-acceptance/DOCKS.md` — first complete paid-entitlement and publisher-economy release boundary.
- `F05-I-billing-and-entitlements/DOCKS.md` — Tosh+ / Tosh++ checkout, webhooks, and access state.
- `F05-J-deferred-withdrawals/DOCKS.md` — internal earnings, deferred KYC, Connect onboarding, and on-demand transfer flow.
- `F05-K-engagement-revenue-ledger/DOCKS.md` — qualified usage, favorite boost, pool calculation, and immutable ledger.
- `F05-L-refunds-disputes-tax-and-compliance/DOCKS.md` — reserve, correction, fraud, tax, global, and legal operations.
- `F05-M-earnings-statements-and-withdrawal-dashboard/DOCKS.md` — publisher earnings UI, statements, and withdrawal states.
