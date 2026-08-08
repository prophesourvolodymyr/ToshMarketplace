# F05-J — Deferred Developer Withdrawals

F05-J defines the publisher balance and on-demand withdrawal boundary. Developers can publish and accrue eligible earnings without completing payout KYC or configuring a bank account. Verification begins when a developer asks to withdraw, while Stripe and applicable law remain authoritative for requirements that may become due earlier.

## What We Build

- Tosh-owned internal earnings balance linked to a publisher and account.
- Clear distinction between accruing, available, held, and paid amounts.
- On-demand withdrawal for any available balance with no Tosh threshold.
- Country/currency availability checks before onboarding and transfer.
- Stripe Connect hosted onboarding launched only when withdrawal requires it.
- Provider requirement and capability reconciliation through Connect webhooks.
- Idempotent transfer and payout orchestration with no automatic monthly transfers.
- Verification failure, unsupported country, risk hold, refund, dispute, reversal, and retry states.
- Secure provider-link storage without KYC documents, bank details, or provider secrets in ToshMarketplace.

## Balance Meaning

Before withdrawal, a publisher’s balance is an internal Tosh ledger claim backed by closed allocation lines and the platform’s collected receipts. It is not described as money already deposited in the developer’s bank account, and Tosh does not create an unverified connected-account balance merely to display a number.

Stripe’s platform balance holds the customer receipts and any platform reserve required by the configured charge model. Tosh may transfer an approved amount to a connected account only after the provider permits the transfer. The dashboard labels `available to withdraw` as a ledger state, not as a completed payout.

No Tosh job sends automatic monthly transfers. Monthly period close exists for calculation, statements, reserves, and corrections. A developer explicitly requests a withdrawal when ready.

## Withdrawal Flow

1. The publisher opens the web Earnings surface.
2. Tosh shows available balance, held amounts, country/currency availability, current adjustments, and the periods included.
3. The publisher requests any positive amount no greater than available balance.
4. Tosh creates an idempotent withdrawal request and freezes that ledger amount.
5. If no payout identity exists, Tosh creates or links a provider connected account in the platform-controlled onboarding flow.
6. Tosh creates a single-use hosted Account Link and opens it in the external browser.
7. The developer supplies the identity, tax, business, bank, and capability information currently required by Stripe for that country and account.
8. Tosh consumes `account.updated` and related Connect events and re-checks requirements/capabilities.
9. When the connected account permits transfer and payout, Tosh creates the platform-to-connected-account transfer with an idempotency key.
10. The provider payout step moves funds to the verified external account according to the configured on-demand/manual schedule.
11. Tosh records transfer/payout identifiers and marks the request paid only after the provider confirms the relevant state.
12. A failure leaves the ledger and request history intact and exposes a safe retry or support path.

The provider may require information before the developer reaches withdrawal. The product promise is “no KYC required to develop, publish, and accrue”; it is not a promise that Stripe will never request information before a capability is allowed.

## State Machine

| State | Meaning | User action |
|---|---|---|
| No payout identity | Earnings exist only in Tosh ledger | Request withdrawal to begin onboarding |
| Country unavailable | Provider/currency cannot support the requested destination | Change destination when supported or contact support; balance remains auditable |
| Withdrawal requested | Amount is frozen and request is idempotently recorded | Wait for onboarding or cancel before transfer creation |
| Onboarding required | Hosted Connect flow is available | Complete provider onboarding externally |
| Onboarding abandoned | User left or link expired before completion | Resume with a new single-use link; frozen amount remains safe |
| Verification pending | Stripe is reviewing supplied information | Wait; Tosh polls through webhooks/reconciliation only |
| Verification failed | Provider returned remediation requirements or rejection | Follow the safe remediation/support path; no duplicate account or transfer |
| Payout capability unavailable | Requirements, country, risk, or account state blocks payout | Resolve requirements or appeal through the provider flow |
| Transfer pending | Tosh has submitted a transfer or provider is processing it | Do not submit another transfer; reconcile by provider ID |
| Payout pending | Connected balance exists but external payout is processing | Show provider-independent pending state |
| Paid | Transfer and payout are confirmed at the configured boundary | View immutable amount/date/currency/reference |
| Failed retryable | Provider failure did not complete transfer/payout | Retry the same request safely after reconciliation |
| Held | Trust, fraud, legal, reserve, or dispute policy blocks release | View safe reason and support/appeal state |
| Reversed/adjusted | Later refund, dispute, or provider reversal changed the economics | View adjustment; future balance may offset the amount |
| Canceled | Request ended before transfer creation | Unfreeze the unused amount and retain audit history |

## Amount and Currency Rules

- No Tosh minimum threshold exists.
- The requested amount cannot exceed the available ledger balance.
- Provider minimum transfer/payout amounts, currency precision, fees, and country restrictions still apply.
- A multi-currency publisher chooses a supported destination/currency through provider onboarding; Tosh does not silently convert an amount.
- Any disclosed provider fee or conversion effect appears before confirmation when available.
- A failed request never deducts the amount permanently; a transfer-created request remains frozen until paid, reversed, or explicitly adjusted.

## Deferred KYC and Data Boundary

Before withdrawal, Tosh may ask for ordinary account and publisher information needed for public listings and fraud prevention. It does not collect government ID images, tax documents, bank account details, or biometric data solely to enable development or publishing.

At withdrawal, the hosted provider flow collects sensitive data directly. Tosh stores only:

- provider connected-account identifier;
- capability and requirement status;
- country/currency and safe availability projection;
- onboarding URL expiry metadata, never the URL as a public record;
- safe failure category and remediation reference;
- transfer/payout identifiers and timestamps.

The client cannot upload KYC documents to marketplace API routes. Support tooling must not copy provider documents into marketplace logs or object storage.

## Refunds, Disputes, and Negative Balances

A separate charge and transfer model leaves the platform responsible for the platform charge’s fees, refunds, and chargebacks. If money has already been transferred, Tosh can reverse or offset the transfer only where the provider and account state permit it. If a developer has not withdrawn, a negative ledger adjustment can offset future available earnings. If money has been paid, the publisher agreement and platform reserve define recovery and support handling.

A refund or dispute never edits a closed earnings statement. It appends an adjustment tied to the source charge, affected plan period, product allocation, and policy version. The dashboard distinguishes an actual financial correction from a provisional reserve hold.

## Security and Idempotency

- Every withdrawal request has a unique Tosh ID and provider idempotency key.
- Browser retries, webhook retries, worker retries, and support replays cannot create duplicate transfers.
- The service verifies current ledger balance, publisher ownership, account status, provider account scope, currency, and capabilities before transfer creation.
- A provider timeout triggers reconciliation, not blind retry.
- Connect webhook signatures and event IDs are verified and deduplicated.
- Provider secret keys, account links, bank data, tax data, and KYC data never appear in browser bundles, logs, public APIs, or AI review prompts.

## Legal and Operational Boundary

Deferred onboarding is a product and integration policy, not a waiver of payment, tax, sanctions, money-transmission, consumer-protection, or marketplace obligations. The platform must obtain jurisdiction-specific legal and tax advice before storing balances for global publishers or promising withdrawal in a country.

Stripe recommends holding funds only for a clear purpose and with a commitment to transfer or pay them when a precondition is satisfied. Tosh’s stated purpose is period close, refund/dispute reserve, and developer-requested withdrawal; arbitrary indefinite custody is not part of the contract.

## Files

- `src/withdrawals.ts` — request state, account link, transfer, payout, and reconciliation orchestration.
- `src/ledger.ts` — balance availability, freeze, release, and adjustment operations.
- `src/webhooks.ts` — Connect event normalization and deduplication.
- `src/http.ts` — authenticated withdrawal and safe provider-status routes.
- `src/storage.ts` — provider-link, withdrawal, and audit persistence.
- `src/web/publisher.ts` — web earnings and hosted onboarding surface.

## Dependencies

- `F05-A` — account/publisher ownership and Developer Status.
- `F05-K` — immutable plan-period allocation and available-balance inputs.
- `F05-L` — refund, dispute, reserve, tax, fraud, and country policy.
- `F05-M` — user-facing statement and withdrawal states.
- Stripe Connect onboarding: https://docs.stripe.com/connect/marketplace/tasks/onboard
- Stripe verification: https://docs.stripe.com/connect/handling-api-verification
- Stripe account balances and holding: https://docs.stripe.com/connect/account-balances
