# F05-K — Engagement Attribution and Revenue-Share Ledger

F05-K defines how Tosh converts subscription receipts and privacy-preserving qualified usage into publisher earnings. It is the economic source of truth. Stripe moves money and reports payment state; it does not decide which app earned a share.

## What We Build

- Versioned plan-period and pool-period records.
- Net-receipts inputs and published pool-rate configuration.
- Server-validated aggregate usage ingestion with idempotency and caps.
- Favorite-app selection and capped boost weighting.
- Per-plan, per-product allocation calculation with release provenance.
- Immutable publisher ledger entries, adjustments, holds, and reconciliation.
- Period-close, correction, fraud-hold, appeal, refund, and dispute behavior.
- Privacy-safe publisher statements that explain the formula without exposing customers.

## Economic Scope

Tosh+ and Tosh++ use separate plan pools because Tosh++ grants access to a larger catalog. Tosh++ subscribers may use ordinary or premium products; only products eligible for Tosh++ can compete for a Tosh++ subscriber’s units. A premium product never receives a Tosh+ allocation because Tosh+ cannot grant its use.

A product can earn from both pools when it is eligible and receives qualified units from both subscriber populations. A publisher can own ordinary and premium products; each product’s eligibility is evaluated independently.

## Inputs

### Subscription-period input

- Tosh account ID and plan ID.
- Provider customer/subscription/invoice references.
- Period start/end and effective plan segments.
- Paid/entitled/grace status and entitlement scope.
- Currency and receipt amount.
- Tax, processing-cost, refund, credit, discount, proration, and chargeback lines.
- Billing policy and pool-policy version.

### Product input

- Product ID, publisher ID, host component ID, and release ID.
- Ordinary or premium eligibility.
- Published/review/quarantine/revocation state and effective timestamps.
- Host compatibility and supported platform context.
- Publisher restriction or financial-hold state.

### Usage input

A usage record contains only the minimum data needed to validate attribution:

- opaque account and product/release IDs;
- plan-period ID;
- host ID and capability/action category;
- server-observed timestamp or a signed host event timestamp;
- event idempotency key;
- policy version and validation result.

It does not contain widget content, media content, credentials, raw runtime payloads, exact screen data, or an indefinite user activity stream.

## Qualified Usage Policy

A qualified base unit requires all of these conditions:

1. The account had a verified entitlement for the product and plan at the event time.
2. The product release was published and eligible for the host and plan.
3. The host or trusted service reports a meaningful declared action, not merely an impression, install, or process launch.
4. The event is authenticated or otherwise server-verifiable and passes product/release/account scope checks.
5. The event is not a duplicate, replay, impossible timestamp, or known automation/fraud pattern.
6. The account, product, and release remain within the policy’s period and caps.

The initial implementation should count at most one base unit for a product/account per qualified active day and enforce a bounded maximum per product/plan period. The exact cap, action allowlist, timezone rule, and policy rate are versioned configuration published before they affect a period; a client cannot change them retroactively.

The service stores aggregate counters after validation. Fine-grained intake records have a bounded retention window sufficient for deduplication, fraud review, period close, and an active appeal, then are deleted or irreversibly aggregated according to the privacy schedule.

## Favorite-App Boost

A subscriber can designate one favorite/primary app from the products they are entitled to use. The choice is account-level but evaluated separately for each plan period.

- A favorite selection is explicit and accessible.
- A new choice becomes effective at the server-recorded time and never changes closed or prior usage.
- The policy permits at most one change per plan period unless support performs a recorded correction.
- The favorite adds a capped bonus weighting to the app’s validated base units.
- The boost rate and cap are public, versioned policy values; they are not a hidden publisher-specific multiplier.
- A product that is not published, eligible, or entitled at calculation time receives no favorite boost.
- An invalid favorite does not silently redirect the bonus to another publisher. The base units remain attributable among eligible products and the ineligible bonus is recorded as unallocated.

The boost is an encouragement signal, not a full direct-payment switch. If only one eligible product receives qualified units, that product can receive the full share of the subscriber’s units without relying on the favorite boost.

## Pool Formula

F05 does not use a fixed `$6` allocation. Each plan has a published pool-rate version.

```text
net_distributable_receipts
  = successfully collected receipts
    - applicable customer taxes collected by the platform
    - payment-processing/platform payment costs
    - refunds and credits
    - chargeback losses
    - discounts and prorations

plan_pool
  = max(0, net_distributable_receipts) × plan_pool_rate

subscriber_product_units
  = validated_base_units + capped_favorite_boost_units

product_allocation
  = sum(subscriber_product_units for product)
    ÷ sum(subscriber_product_units for all eligible products in plan period)
    × plan_pool
```

The receipt basis and pool rate are stored with the period. If receipts are still pending, the period cannot close into withdrawable allocations. If no eligible product receives a unit, the denominator is zero and the service creates an explicit unallocated pool line rather than dividing by zero or inventing usage.

Amounts are stored in the smallest supported currency unit and rounded by a deterministic largest-remainder or equivalent documented method. Rounding residuals are recorded as a named unallocated/reconciliation line; they are never silently assigned to the first product.

## Period Lifecycle

| State | Behavior |
|---|---|
| Open | Accept validated aggregate usage and favorite choices; values are provisional. |
| Awaiting receipts | Wait for settled billing/refund inputs; no withdrawable allocation. |
| Calculating | Freeze eligible inputs, snapshot denominator, calculate lines, and validate invariants. |
| Calculated | Publish a provisional statement to the publisher; withdrawal remains blocked until close/reserve policy permits. |
| Closed | Make calculation inputs and allocation lines immutable. |
| Adjustment-open | Append a refund, dispute, fraud, trust, or support correction without rewriting the original period. |
| Locked | Stop ordinary edits after retention/legal boundary; later corrections require a controlled adjustment record. |

A period is identified by plan, account population, currency, period dates, and policy version. An upgrade/downgrade creates plan segments and never attributes an event to the wrong plan.

## Ledger Records and Invariants

The ledger contains:

- receipt line and source provider references;
- pool line and policy version;
- subscriber-period aggregate denominator contribution;
- product/publisher allocation line;
- favorite boost line;
- reserve/hold line;
- refund, dispute, fraud, moderation, and support adjustment line;
- withdrawal freeze, transfer, payout, reversal, and balance movement line.

Invariants:

- Provider invoice/event IDs are processed once.
- Usage event IDs and aggregate counters are idempotent.
- Each allocation line points to exactly one publisher, product, plan period, calculation policy, and currency.
- Product allocations plus unallocated and adjustment lines reconcile to the plan pool.
- Publisher balances equal the sum of ledger lines minus paid transfers and explicit adjustments.
- Closed periods never mutate; corrections append signed entries.
- A withdrawal cannot spend a held, provisional, or already-frozen amount.
- Recalculation with identical closed inputs yields identical lines and IDs.

## Edge Cases

- **No app used:** pool line is explicit unallocated revenue; no app is credited.
- **One app used:** that app receives the subscriber’s entire eligible unit share.
- **Several apps used:** units split by the denominator after boost.
- **App becomes ineligible:** future units stop; prior valid units remain or enter a documented hold.
- **Release update mid-period:** usage retains release provenance; product-level statements may aggregate releases while investigation can identify the source release.
- **Plan upgrade:** usage before and after the effective time belongs to separate plan segments.
- **Proration/discount:** actual collected net receipt is used; displayed list price is not used as a payout basis.
- **Refund after close:** append a source-linked adjustment and offset future available balance where applicable.
- **Publisher suspended:** hold future attribution and withdrawals according to the trust decision; preserve prior records.
- **Fraud spike:** hold affected aggregate or period, never delete evidence to make totals reconcile.
- **Currency residual:** record deterministic residual line.
- **Account deletion:** retain legally required ledger and tax records, remove or anonymize unnecessary personal references.

## Privacy and Anti-Gaming

Subscribers receive a clear notice that aggregate qualified usage supports developer revenue sharing. The service minimizes collection, applies caps, and avoids exposing customer-level attribution to publishers. A publisher sees product totals and policy inputs, not names, device IDs, exact activity, or content.

Anti-gaming controls include server-side entitlement checks, authenticated host events, per-account/product/day caps, release identity binding, duplicate detection, anomaly scoring, coordinated-account detection, and manual hold/review. The algorithm may hold units without exposing detection details; appeal state remains available.

## Files

- `src/engagement.ts` — usage intake, validation, aggregation, caps, favorite policy, and retention.
- `src/ledger.ts` — pool, allocation, balance, adjustment, freeze, and reconciliation records.
- `src/billing.ts` — settled receipt and plan-period inputs.
- `src/publishing.ts` and `src/catalog.ts` — release eligibility and effective timestamps.
- `src/storage.ts` and migrations — durable aggregate/ledger persistence.
- `src/http.ts` — safe publisher statement and aggregate projections.
- `src/engagement.test.ts` and `src/ledger.test.ts` — deterministic edge, invariant, replay, and rounding contracts.

## Dependencies

- `F05-I` — plan, entitlement, receipt, refund, and period state.
- `F05-G` — release/trust eligibility, holds, and appeals.
- `F05-J` — balance availability and withdrawal freeze/transfer.
- `F05-L` — financial corrections, reserve, fraud, tax, and global policy.
- F04 product, release, host, capability, and publisher contracts.
