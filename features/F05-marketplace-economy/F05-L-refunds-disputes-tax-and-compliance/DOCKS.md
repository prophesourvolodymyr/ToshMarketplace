# F05-L — Refunds, Disputes, Reserves, Tax, Fraud, and Compliance

F05-L defines the operational and legal-risk boundary around customer receipts and publisher earnings. It ensures that global publishing and deferred withdrawals remain transparent without claiming that Stripe or Tosh automatically solves tax, money movement, sanctions, consumer-protection, or fraud obligations.

## What We Build

- Receipt, refund, credit, dispute, chargeback, and transfer-reversal reconciliation.
- Platform and connected-account reserve policy.
- Net-receipts and pool-rate configuration with effective dates.
- Customer tax and publisher tax-data integration boundaries.
- Global country, currency, capability, sanctions, and prohibited-activity checks.
- Fraud detection, financial holds, manual review, and appeal state.
- Privacy, retention, deletion, legal hold, and support access rules.
- Publisher terms that explain attribution, adjustments, withdrawal timing, and recovery rights.
- Operational reports that reconcile provider balances, Tosh ledger balances, and transfers.

## Refund and Dispute Policy

A customer refund or dispute affects the platform charge first. The service receives provider events, identifies the affected subscription period and product allocation, and appends a correction. A refund does not silently mutate a closed statement.

1. Record the provider refund/dispute event idempotently.
2. Resolve the source charge, invoice, plan period, currency, and prior receipt lines.
3. Determine whether the pool period is open, closed, paid, or under reserve.
4. Append a negative receipt/adjustment line using the current correction policy.
5. If a transfer has not occurred, reduce available publisher balances or hold the relevant amount.
6. If a transfer occurred, request a provider transfer reversal where supported or carry a publisher debit against future earnings according to terms.
7. If a payout already reached an external account, use the platform reserve, future offset, support, and contractual recovery path; never create a fake compensating allocation.
8. Update statements with the source event, adjustment category, and resulting balance.

The platform must not claim that a refund automatically reverses separate transfers. Provider transfer behavior, connected-account status, and available balance are reconciled explicitly.

## Reserve and Negative Balance

A reserve delays withdrawal or retains a platform balance to cover predictable refunds, disputes, and connected-account losses. It is distinct from a publisher allocation and is shown separately in statements.

- The reserve policy has a documented purpose, scope, start/end conditions, and release rules.
- A reserve cannot be used to make a closed calculation appear smaller without an adjustment line.
- A connected publisher with a negative correction balance cannot withdraw further funds until the negative amount is resolved or the platform’s legal/contractual recovery path applies.
- A platform-level reserve may be required when the charge model leaves Tosh responsible for fees, refunds, chargebacks, or connected-account negative balances.
- Provider reserve and Tosh reserve are reconciled separately; one is never assumed to cover the other.
- Manual reserve changes require an authorized actor, reason, affected records, and audit event.

## Tax Boundary

The platform must decide, with qualified tax counsel, who is responsible for customer sales tax/VAT/GST, invoices, developer reporting, withholding, and marketplace/platform obligations in each operating jurisdiction. Stripe Tax or another tax adapter can provide calculations or collection support but does not make Tosh’s legal model correct by itself.

The service records:

- customer receipt and tax lines as provider-reported/configured values;
- plan/currency/country and effective tax configuration;
- publisher payout identity and provider tax requirement status;
- tax/reporting statement references;
- adjustments and refunds that change taxable amounts.

Tosh does not collect publisher identity documents or tax forms before withdrawal unless the provider or law requires them. At withdrawal, the provider onboarding flow may require tax information before enabling payout. Tax-sensitive data stays with the provider where possible and is not copied into public dashboard projections.

## Global Payout Policy

The public catalog and development flow can be globally reachable when product and policy rules permit. Withdrawal is gated by:

- supported publisher country;
- supported payout currency and destination;
- provider account/capability availability;
- sanctions and prohibited-person screening;
- account and publisher status;
- current legal and tax configuration;
- risk and fraud state.

A developer status toggle does not bypass sanctions, prohibited-activity, age, consumer-protection, export, tax, or provider restrictions. Unsupported countries show a stable unavailable state before a withdrawal request; the ledger remains auditable and the product does not promise an immediate bank payout.

## Fraud and Abuse

The system monitors both usage and money movement for:

- synthetic subscribers or publisher accounts;
- automated usage or action loops;
- coordinated favorite selection;
- self-dealing or circular transfers;
- copied packages and namespace/signature reuse;
- payment testing, stolen instruments, refund abuse, or chargeback patterns;
- impossible country/device/account transitions;
- repeated payout failures or connected-account identity mismatches;
- manipulation of release/version or entitlement state.

Fraud signals can hold usage, period close, earnings, or withdrawal. The system records a safe reason category and restricted evidence reference. It does not disclose detection thresholds in public responses. Publishers can appeal where policy allows.

## Compliance and Legal Review Gates

Before production global payouts, the operating plan must resolve:

- merchant-of-record and seller-of-record responsibilities;
- publisher terms and revenue-share contract language;
- consumer cancellation, refund, renewal, and receipt requirements;
- tax collection/reporting and developer tax forms;
- payment-facilitation, stored-value, money-transmission, and custody analysis for deferred balances;
- sanctions, prohibited products, age, export, and geographic restrictions;
- privacy notice, usage-attribution consent, data minimization, retention, deletion, and access requests;
- incident response, account closure, abandoned balances, death/incapacity, and unclaimed-property handling;
- provider Connect agreement, account controller, service agreement, and capability configuration.

These are external legal/product prerequisites, not fields that the browser can infer or a test fixture can waive.

## Failure States

| State | Behavior |
|---|---|
| Refund pending | Mark source receipt pending and delay final correction until provider status is authoritative. |
| Refund succeeded | Append correction and update available/held balances. |
| Dispute opened | Hold affected funds and show a safe dispute state; do not assume the outcome. |
| Dispute won | Release the documented hold or append a reversal of the temporary adjustment. |
| Dispute lost | Finalize the negative receipt/ledger correction and recovery path. |
| Provider reversal failed | Retain a recovery obligation and retry/reconcile without duplicating funds. |
| Tax configuration unavailable | Do not create a globally marketed checkout state that lacks required tax handling. |
| Country unsupported | Block withdrawal/checkout as configured and retain clear remediation state. |
| Fraud review | Hold affected usage or withdrawal; preserve evidence and appeal state. |
| Legal hold | Freeze the relevant records and withdrawals; retain history. |
| Service outage | Preserve last safe state, reject unpersisted financial transitions, and reconcile provider events after recovery. |

## Files

- `src/billing.ts` — receipt, refund, dispute, tax, and provider event inputs.
- `src/ledger.ts` — adjustments, reserve, negative balance, and reconciliation.
- `src/withdrawals.ts` — country/capability/risk gating and transfer correction.
- `src/engagement.ts` — usage fraud, hold, and period eligibility.
- `src/publishing.ts` — product/release trust and publisher restrictions.
- `src/storage.ts` — immutable financial/audit records and legal holds.
- `src/http.ts` — safe status, support, appeal, and statement projections.

## Dependencies

- `F04-F/F04-G` — trust, moderation, source/license, and appeals.
- `F05-I` — billing receipt, refund, subscription, and plan state.
- `F05-J` — withdrawal, Connect, provider capability, and transfer state.
- `F05-K` — pool calculation and correction inputs.
- Stripe separate charges/transfers: https://docs.stripe.com/connect/separate-charges-and-transfers
- Stripe account balances/holding: https://docs.stripe.com/connect/account-balances
- Stripe verification requirements: https://docs.stripe.com/connect/handling-api-verification
