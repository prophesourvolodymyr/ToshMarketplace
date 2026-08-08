# F05-B — Publisher Dashboard and Earnings Surface

F05-B defines the private publisher workspace for creating products, reading F04 review state, understanding eligible earnings, and requesting an on-demand withdrawal. It is a web/API contract; it does not execute widget code, expose KYC documents, or replace host-owned installation controls.

## What We Build

- Account and Developer Status settings with safe enable, disable, restriction, and support states.
- Publisher profile and namespace management.
- Product, host component, widget, release, source, license, capability, and review views that consume F04 private projections.
- Earnings overview with current status, period summaries, app-level allocation lines, adjustments, reserve state, and withdrawal eligibility.
- Favorite-app and engagement explanation surfaces without exposing customer identity or raw usage events.
- Withdrawal request flow that opens hosted Connect onboarding only when needed.
- Immutable downloadable or browser-readable statements with calculation-policy version and provider references.
- Safe support, appeal, refund/dispute, and payout-failure messages.

## Workspace Composition

The dashboard uses the existing ToshMarketplace rail and system typography. The private workspace has:

1. **Publisher header:** account display name, Developer Status, publisher status, and support action.
2. **Products:** draft, review, published, quarantined, revoked, and archived release summaries.
3. **Earnings:** available balance, period close state, held reserve, negative adjustments, and lifetime paid amount.
4. **Statements:** one immutable statement per closed plan period with app allocation lines.
5. **Withdrawal:** amount input, country/currency availability, verification state, hosted onboarding link, transfer status, and support path.
6. **Settings:** publisher contact, source/license defaults, terms versions, favorite-app policy explanation, and account controls.

The dashboard never renders account passwords, payment methods, bank details, KYC documents, raw Stripe objects, client secrets, private reviewer prompts, or raw customer engagement records.

## Earnings Data Model

The dashboard consumes safe projections of:

- `plan`: Tosh+ or Tosh++.
- `periodStart` and `periodEnd`.
- `periodStatus`: open, calculating, closed, adjustment-open, or locked.
- `netDistributableReceipts` for the publisher’s permitted statement scope.
- `poolRate` and `policyVersion`.
- `qualifiedUnits` and the aggregate unit denominator.
- `favoriteBoostUnits` shown separately from base usage units.
- `allocationAmount` per product and release.
- `reserveAmount`, `adjustmentAmount`, and adjustment reason category.
- `availableBalance`, `pendingBalance`, `paidBalance`, and `negativeBalance`.
- `withdrawalStatus` and provider transfer reference, if paid.

The publisher sees enough arithmetic to reproduce the statement but never sees another user’s identity, exact activity dates, content, host runtime data, or other publishers’ allocations.

## State Behavior

| State | Dashboard behavior |
|---|---|
| Signed out | Public catalog remains available; private routes redirect to account sign-in without leaking whether a publisher exists. |
| Account, Developer Status off | Show a clear enable action and explain that local development remains free and public publishing requires Developer Status. |
| Developer Status enabled, no product | Show an empty product state with draft creation and local-development links. |
| Product draft | Show editable metadata and submit action; published release data remains separate. |
| Submission validating/under review | Show stable status and safe validation/review summary; do not expose private reviewer prompts or artifact internals. |
| Product published | Show release, public preview, compatibility, earnings eligibility, and release-management actions. |
| Product quarantined/revoked | Show safety status, safe reason, appeal path, and earnings hold/adjustment state. |
| No earnings | Explain that only eligible published products used by entitled subscribers accrue allocation. |
| Period open | Show estimated aggregate units and mark values provisional. Provisional values cannot be withdrawn. |
| Period calculating | Disable edits to calculation inputs and show a stable calculating state. |
| Period closed | Show immutable allocation lines, policy version, adjustments, and available/reserved distinction. |
| Verification required | Show withdrawal amount and a hosted onboarding action; no KYC form is embedded or simulated by Tosh. |
| Verification pending/failed | Show provider-independent remediation copy and retain the frozen request. |
| Withdrawal paid | Show transfer date, amount, currency, and safe provider reference. |
| Withdrawal failed | Show whether retry is safe, keep the ledger intact, and never create a duplicate transfer from a refresh. |
| Service unavailable/offline | Keep cached safe statement content when available; mark current balance stale and disable destructive or payout actions. |

## Product and Earnings Interaction

Product pages link to earnings lines without making an earnings promise from current usage. A product may show:

- whether it is eligible for the ordinary or premium plan;
- whether it is currently published and trusted;
- which closed periods contain allocation;
- whether a release was excluded, held, or corrected;
- a privacy-safe aggregate usage explanation.

A product’s public rating, review, install count, or screenshot impression is not itself an earnings unit. The dashboard labels any usage-derived value as an accounting aggregate, not a user-level metric.

## Withdrawal Interaction

The user enters an amount no greater than the available ledger balance. With no Tosh threshold, any available amount is accepted subject to provider minimums, transfer fees, currency constraints, and risk holds. The confirmation view shows:

- requested amount;
- estimated transfer amount after disclosed provider costs, if known;
- currency and destination availability;
- periods and adjustments included;
- whether hosted verification is required;
- whether the request is frozen while verification completes.

After confirmation, the amount is not returned to available balance until the request is canceled or fails before transfer creation. A transfer-created request remains tied to its provider idempotency key and cannot be replayed by a browser retry.

## Accessibility and Motion

- All account, earnings, and withdrawal controls have visible labels and state text.
- Status is conveyed by text and icon as well as color.
- Balance changes are announced through an `aria-live` region with a concise, non-sensitive message.
- Tables and statement lines are keyboard navigable and retain column headers on narrow layouts.
- The favorite-app control exposes the effective period and the current selected product to screen readers.
- Loading skeletons preserve layout. Reduced motion removes shimmer, stagger, and transform while preserving state replacement.
- Hosted onboarding is a normal external navigation with a return path; it is not trapped in a modal or iframe without provider support.

## Files

- `src/web/account.ts` — authenticated account settings and private publisher workspace browser surface.
- `src/web/catalog.css` and shared private styles — rail, glass surfaces, status, table, and responsive rules.
- `src/http.ts` — authenticated publisher, earnings, statement, and withdrawal projections.
- `src/domain.ts` — safe dashboard view models.
- `src/storage.ts` — statement and withdrawal read models.
- `src/publishing.ts` — product/release status consumed by the dashboard.
- `src/withdrawal-boundary.ts` — explicit deferred payout request state and deterministic local adapter.

## Implemented Private Boundary

The current service slice exposes the following authenticated publisher routes. Each response uses the existing `/v1` error envelope and private responses are marked `Cache-Control: no-store`.

| Route | Method | Projection |
|---|---|---|
| `/v1/publishers/{publisherID}/dashboard` | `GET` | Account and publisher header, F04 product/component/widget/release/review projections, earnings overview, statements, withdrawal state, and safe capabilities. |
| `/v1/publishers/{publisherID}/earnings` | `GET` | Typed aggregate periods, balances, pool policy, units, reserves, adjustments, and eligibility lines. |
| `/v1/publishers/{publisherID}/statements` | `GET` | Immutable statements for closed, adjustment-open, or locked periods. |
| `/v1/publishers/{publisherID}/statements/{statementID}` | `GET` | One statement; `?format=download` returns a browser-readable safe text representation. |
| `/v1/publishers/{publisherID}/withdrawal` | `GET` | Availability and local request state. `/withdrawals` is an equivalent plural route. |
| `/v1/publishers/{publisherID}/withdrawal` | `POST` | Validates available balance, country/currency availability, and idempotency, then records a frozen local-preview onboarding-required request without creating a payout. |
| `/v1/publishers/{publisherID}/settings` | `GET` | Safe account and publisher settings projection. |

`src/publisher-dashboard.ts` is the ownership-checked projection service. `src/earnings-projections.ts` and `src/withdrawal-boundary.ts` are explicit provider interfaces with deterministic memory adapters. The development fixture and `src/web/account.ts` label the adapter as local preview; they do not implement Stripe Connect, production engagement attribution, tax/fraud decisions, or a live transfer. The account and dashboard web shell keeps public catalog discovery separate from private account access and provides signed-out, loading, error, enabled, stale, statement, and frozen-withdrawal states with narrow-layout and reduced-motion styling.

## Dependencies

- `F05-A` — account identity, Developer Status, publisher status, and ownership.
- `F04-A/F04-B/F04-F/F04-G` — product, release, review, moderation, source, and community projections.
- `F05-J` — deferred withdrawal state and Connect onboarding.
- `F05-K` — engagement and pool ledger lines.
- `F05-M` — statement and withdrawal-specific UI contract.
- `../../../STYLES.md` — private web visual hierarchy, product/detail surfaces, accessibility, typography, and motion rules.
