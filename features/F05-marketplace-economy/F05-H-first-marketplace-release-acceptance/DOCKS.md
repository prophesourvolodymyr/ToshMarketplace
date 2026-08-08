# F05-H — First Marketplace Release Acceptance

F05-H defines the first complete release boundary for the Tosh marketplace economy. It is the integration contract that proves the ordinary catalog, premium `++` catalog, free Developer Status, subscription entitlements, engagement ledger, publisher statements, and deferred withdrawal flow can coexist without special-case first-party shortcuts.

## What We Build

- One ordinary published product and one premium `++` product represented through the same F04 catalog and release models.
- A free local Developer Mode flow targeting the first-party Music Player and any other adopted host contract.
- Developer Status enablement from account settings without payment or KYC onboarding.
- Web Tosh+ and Tosh++ checkout entry points with verified entitlement projection.
- Ordinary and premium tabs that show public metadata while gating installation and use correctly.
- Deterministic qualified-use fixtures for one subscriber using one app, multiple ordinary apps, and a premium app.
- Monthly pool close with net-receipts input, favorite boost, allocation lines, statements, and no automatic payout.
- On-demand withdrawal that starts hosted Connect onboarding only when requested.
- Provider failure, refund, dispute, quarantine, and account-restriction states with immutable history.
- Native handoff contracts that reuse the same account, entitlement, product, and trust states.

## Integration Narrative

```text
free host + Developer Mode
        │
        ▼
account → Developer Status → signed submission
        │                         │
        │                         ▼
        │                 validation/review/release
        │                         │
web checkout ───────────► public ordinary/++ catalog
        │                         │
verified billing ───────► entitlement-aware host handoff
                                  │
                           qualified aggregate use
                                  │
                           pool period calculation
                                  │
                           publisher statement
                                  │
                           on-demand withdrawal
                                  │
                    hosted Connect verification/transfer
```

The first release must use the same public domain identifiers, API envelopes, policy versions, and state transitions that later products use. It must not embed a “first-party app” bypass for subscription, trust, entitlement, or withdrawal behavior.

## Product and Plan Matrix

| Surface | Tosh+ | Tosh++ |
|---|---|---|
| Ordinary catalog | Browse and use when compatibility and host verification pass | Browse and use when compatibility and host verification pass |
| Premium `++` tab | Visible metadata, locked install/use action with upgrade explanation | Visible and entitlement-unlocked |
| Free local Developer Mode | Available independently of plan | Available independently of plan |
| Public publishing | Available with Developer Status; no paid plan required | Same |
| Earnings | Eligible published products can receive ordinary-plan allocations | Eligible ordinary or premium products can receive premium-plan allocations when used |
| Withdrawal | Same deferred KYC and on-demand flow for all publishers | Same |

## Required Accounting Scenarios

The integration must represent these scenarios in deterministic fixtures and service contracts:

- A full-price Tosh+ period with one eligible ordinary app used once per qualified day.
- A Tosh+ period with multiple ordinary apps; units split by the published formula.
- A Tosh++ period with an ordinary app and a premium `++` app; only products the plan can use compete for that plan’s units.
- A favorite app selected before the period closes; the capped bonus appears as a separate statement input.
- Favorite app becomes ineligible; the bonus is not silently reassigned to a different publisher.
- No qualified use; no app allocation is invented.
- Refund or chargeback after period close; an adjustment line is appended and the original statement remains unchanged.
- Release quarantine during an open period; future units stop or hold at the policy timestamp.
- Developer accrues an available balance without a connected account; dashboard shows pending payout onboarding, not a bank balance.
- Withdrawal requested for any amount; hosted onboarding is required and no monthly transfer job runs automatically.
- Verification failure or unsupported country; balance remains auditable and withdrawal is held with remediation copy.
- Provider transfer timeout; retry does not duplicate the transfer.

## Acceptance States

| Boundary | Required result |
|---|---|
| Free development | Local package runs only under host Developer Mode and never appears as a public paid product. |
| Developer Status | Account can enable status in settings; status is server-authoritative and audited. |
| Publishing | Ordinary and premium products use the same validation, signing, review, and release lifecycle. |
| Catalog | Ordinary and `++` tabs are distinct; public metadata is safe; gated actions explain plan requirements. |
| Billing | Entitlement changes come from verified webhooks and survive refresh/retry without duplication. |
| Host handoff | Compatibility, entitlement, package verification, capability, and consent remain separate predicates. |
| Attribution | Qualified aggregate usage is capped, idempotent, privacy-safe, and tied to a plan/release/policy version. |
| Calculation | Pool and app lines reconcile; closed periods are immutable; corrections append adjustments. |
| Earnings | Publisher sees pending/available/held/paid states without customer-level data. |
| Withdrawal | No automatic monthly payout; on-demand request invokes deferred provider onboarding and safe transfer reconciliation. |
| Safety | Quarantine, revocation, fraud, refund, and dispute states cannot erase historical records or create unsupported payouts. |
| Native client | Swift client consumes the same contracts and opens web billing/withdrawal flows without secrets or KYC documents. |

## Files

- `src/domain.ts` — integrated plan, entitlement, usage, ledger, and withdrawal models.
- `src/http.ts` — versioned public and authenticated routes.
- `src/web/catalog.ts` — ordinary/premium tab and safe gate presentation.
- Future `src/web/publisher.ts` — account, earnings, and withdrawal workspace.
- `src/billing.ts`, `src/engagement.ts`, `src/ledger.ts`, `src/withdrawals.ts` — integration services.
- `src/*-test.ts` — deterministic cross-boundary contracts and provider fixtures.
- Native host client files — entitlement and external web handoff consumers.

## Dependencies

- `F05-A` through `F05-G` — account, dashboard, player, infrastructure, native handoff, host verification, and trust contracts.
- `F05-I` through `F05-M` — billing, withdrawal, ledger, compliance, and earnings surfaces.
- `F04-A/F04-B/F04-C/F04-F/F04-G` — existing verified marketplace foundation.
