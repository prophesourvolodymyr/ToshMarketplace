# F05-M — Developer Earnings Statements and Withdrawal Dashboard

F05-M defines the publisher-facing earnings and withdrawal UI. It makes the revenue-share calculation understandable, keeps customer usage private, and handles deferred payout onboarding without pretending that a pending ledger balance is a completed bank payout.

## What We Build

- Earnings overview for Tosh+ and Tosh++ allocations.
- Period statement list and immutable statement detail.
- Product/release allocation breakdown.
- Net-receipts basis, pool rate, qualified units, favorite boost, residual, reserve, and adjustment explanations.
- Available, pending, held, paid, negative, and withdrawn balance cards.
- On-demand withdrawal amount entry with no Tosh threshold.
- Country/currency availability and provider onboarding state.
- Hosted Connect onboarding handoff and return reconciliation.
- Transfer/payout status, retry, cancellation, support, and appeal states.
- Accessible responsive layout consistent with the marketplace rail and system typography.

## Page Composition

The private web surface uses the existing ToshMarketplace navigation and contains:

- **Earnings header:** publisher name, Developer Status, publisher status, and current plan-pool summary.
- **Balance cards:** available to withdraw, pending period close, held/reserved, negative adjustments, and lifetime paid.
- **Period selector:** Tosh+ / Tosh++, date range, status, currency, and statement version.
- **Allocation table:** product, release provenance, qualified base units, favorite boost units, denominator share, allocation, adjustments, and final line amount.
- **Calculation drawer/section:** formula, net receipt inputs, published pool-rate version, rounding residual, and unallocated amount.
- **Withdrawal panel:** amount, currency/destination availability, onboarding state, frozen request state, provider status, and support link.
- **Activity/audit section:** publisher-visible account actions, status changes, statement corrections, and withdrawal events without private operational evidence.

## Statements

A closed statement is immutable. It contains:

- statement ID and period boundaries;
- plan and currency;
- calculation-policy and pool-rate versions;
- net distributable receipt basis represented by safe aggregate lines;
- total plan pool and unallocated/residual lines;
- product/publisher allocation lines;
- reserve and adjustment lines;
- available balance movement;
- prior-period corrections linked to source category;
- statement publication timestamp.

The statement does not contain customer names, account IDs, exact activity timestamps, device IDs, raw usage events, payment methods, KYC data, bank information, reviewer evidence, or secret provider payloads.

## Withdrawal UI Flow

1. The user chooses an amount up to available balance.
2. Tosh validates balance, currency, country, account status, holds, and current provider availability.
3. The confirmation view distinguishes ledger amount from estimated provider costs and external payout amount.
4. The user confirms; Tosh freezes the amount and shows the withdrawal ID.
5. If onboarding is required, Tosh opens hosted Connect onboarding in the external browser.
6. On return, the web page requests fresh safe status; it does not infer verification from navigation.
7. The UI reflects pending, failed, ready, transfer, payout, paid, held, reversed, or canceled state.
8. A refresh, browser reopen, or duplicate click returns to the existing withdrawal request.

No monthly payout button exists because monthly close and payout are separate concepts. The publisher can request any available balance subject to provider/currency constraints.

## UI States

| State | Visual/content behavior |
|---|---|
| Loading | Stable skeletons for balance, statement rows, and withdrawal panel; preserve selected plan/period. |
| No publisher | Explain Developer Status and public publishing path; do not expose private earnings routes. |
| No earnings | Explain that only eligible published products used by entitled subscribers accrue allocation. |
| Period open | Show provisional aggregate counters with “not withdrawable” label. |
| Calculating | Disable withdrawal and show calculation-in-progress status. |
| Closed | Show immutable statement and available/reserved distinction. |
| No available balance | Show pending/held explanation without a disabled control that hides why. |
| Withdrawal ready | Amount field, country/currency check, confirmation, and onboarding state. |
| Onboarding required | Primary hosted onboarding action, provider-independent explanation, and return context. |
| Verification pending | Show review-in-progress state; no repeat account creation. |
| Verification failed | Show safe reason/remediation category and retry/support action. |
| Unsupported country/currency | Explain why withdrawal cannot start; preserve balance and provide support path. |
| Transfer/payout pending | Show frozen amount and provider-independent progress; disable duplicate submission. |
| Paid | Show final amount, date, currency, and safe provider reference. |
| Failed retryable | Keep the amount frozen or restore it according to transfer stage; offer a single safe retry path. |
| Held/reversed | Explain adjustment/hold category and appeal/support path; preserve prior statement history. |
| Offline/API error | Show cached safe data with stale timestamp; disable payout/status mutations and keep route state. |
| Narrow layout | Stack cards and table rows without horizontal page overflow; allow statement detail to scroll within an accessible bounded region only when needed. |
| Reduced motion | Remove shimmer, transforms, and stagger while retaining direct state replacement, focus, and status announcement. |

## Accessibility and Privacy

- Every balance card has a visible label and a programmatic value.
- Money values include currency and sign; negative adjustments are not conveyed by red alone.
- Tables expose headers and row context to assistive technology.
- The amount field validates numeric precision, positive values, maximum balance, and provider currency constraints with inline text.
- The hosted onboarding link announces that the user is leaving ToshMarketplace and that sensitive information is collected by Stripe.
- Status transitions use an `aria-live` region but never announce private KYC or fraud details in a shared environment.
- Copy/paste and export actions omit secrets, provider account numbers, and customer-level usage.
- User selection, period, and withdrawal amount survive safe refresh but are cleared after a confirmed transfer or explicit cancel.

## Files

- `src/web/publisher.ts` — private earnings and withdrawal renderer/controller.
- `src/web/publisher.css` — semantic tokens, rail integration, tables, statuses, responsive layout, and reduced motion.
- `src/http.ts` — safe statement, balance, withdrawal, and onboarding-link routes.
- `src/domain.ts` — dashboard view models.
- `src/ledger.ts` and `src/withdrawals.ts` — authoritative data and state transitions.
- `src/web/publisher.test.ts` — state, accessibility, privacy, retry, and no-duplicate-withdrawal contracts.

## Dependencies

- `F05-B` — publisher workspace and product context.
- `F05-J` — deferred withdrawal state and provider onboarding.
- `F05-K` — pool, units, allocation, and adjustment data.
- `F05-L` — reserve, refund, dispute, tax, fraud, and global availability states.
- `../../../STYLES.md` — web typography, tokens, spacing, accessibility, motion, and financial status language.
