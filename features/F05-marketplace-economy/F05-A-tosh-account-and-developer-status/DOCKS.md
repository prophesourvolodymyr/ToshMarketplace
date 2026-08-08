# F05-A — Tosh Account and Developer Status

F05-A defines the account boundary that lets anyone develop, publish, accrue earnings, and later request a payout without forcing payment onboarding at account creation. It extends the F04 publisher identity rules; it does not replace account authentication, release validation, trust review, or host permission checks.

## What We Build

- A stable Tosh account identity that owns consumer entitlements, publisher identities, favorite-app choice, earnings ledger ownership, and withdrawal requests.
- A Developer Status control in account settings on the web and in supported Tosh host settings.
- A free path from account creation to local development and public submission.
- Publisher profile creation with stable namespace, display name, support contact, source/license metadata, and terms acceptance.
- Clear separation between account status, Developer Status, publisher status, and payout verification status.
- Country and payout-region metadata sufficient to explain withdrawal availability without collecting identity documents before withdrawal.
- Account restrictions, suspension, deletion, transfer, and recovery behavior that preserves audit history and never silently changes publisher ownership.

## Ownership Model

A Tosh account is the authenticated owner of a publisher namespace, but the publisher record is a separate domain object. Account authentication proves who is acting; the publisher authorization boundary proves which publisher they may modify. A Stripe connected account, when created, is a payout identity linked to the publisher and is not the user’s Tosh password or primary account identity.

The account service must never store publisher passwords, Stripe secret keys, KYC documents, bank account numbers, payment methods, or raw identity-provider tokens in the marketplace service. It may store stable provider subject IDs, status projections, consent timestamps, and redacted failure references.

## Developer Status

Developer Status is an account-level switch that is easy to enable from Settings. Enabling it requires:

- An authenticated Tosh account.
- A unique publisher username or namespace.
- A display name and support contact appropriate for public listings.
- Acceptance of publisher terms, content policy, and source/license obligations.
- A signing identity or signing-key enrollment path managed outside source control.

Developer Status does not require Tosh+ or Tosh++, KYC, a bank account, a Stripe connected account, or a paid plan. It allows product drafts, local development metadata, and submission actions subject to F04 validation and trust rules.

Disabling Developer Status prevents new submissions and publisher edits that require active status. It does not automatically unpublish or delete existing releases. A publisher may still view release history, respond to review, appeal a moderation action, and request withdrawal unless another restriction applies. Account suspension, publisher suspension, quarantine, revocation, or legal hold can impose stronger restrictions.

## States

| State | Account behavior | Publisher behavior | Public behavior |
|---|---|---|---|
| Signed out | No private account data | No publisher action | Public catalog remains available |
| Signed in, Developer Status off | Consumer settings and public browsing work | Local development may remain host-local; public submission controls explain how to enable status | Existing published products remain public if publisher is active |
| Enabling | Setting request is pending and idempotent | Submission controls remain disabled until the server confirms | No public change |
| Enabled | Account owns a stable publisher namespace | Draft, submit, review, release, appeal, and earnings views are available according to status | Published releases follow F04 projections |
| Restricted | Account can read safe explanations and appeal | New publishing or withdrawal actions may be blocked selectively | Existing safe releases follow the recorded moderation policy |
| Suspended | Sign-in may remain available for support and export | Publishing and withdrawals are blocked; no new earnings attribution is created | Public products are handled by trust policy, not by a client toggle |
| Removed | Account access follows retention and legal policy | Publisher ownership is frozen; release history and ledger records remain auditable | Products are removed or archived according to the recorded decision |
| Provider unavailable | Existing local state remains visible with stale-state copy | No destructive status change is inferred from a timeout | Public catalog remains readable |

## Account Creation and Publisher Setup

1. The user creates or signs into a Tosh account through the account provider.
2. The marketplace creates or retrieves the publisher record only when the user chooses Developer Status or a publish action.
3. The service validates namespace availability and reserves the namespace transactionally.
4. The user supplies public display and support metadata and accepts the current publisher terms version.
5. The service enables Developer Status and returns the publisher projection without exposing private account-provider claims.
6. The publisher can create a draft, attach products and host components, and submit through F04.

A failed namespace reservation, terms write, or status transition leaves the prior state intact. Retrying the same request with the same idempotency key returns the existing result rather than creating duplicate publishers.

## Global and Deferred Payout Boundary

The account may record a self-declared country or preferred payout currency for availability messaging, but this is not KYC and cannot be treated as verified. At withdrawal time, Stripe Connect requirements determine the actual identity, tax, business, bank, and capability data needed.

A developer can accrue an earnings claim before payout onboarding. The account page must say that the claim is not yet withdrawable until the connected-account requirements are complete. Unsupported countries show a clear “withdrawal unavailable” state rather than silently deleting or promising the balance.

## Account and Publisher Edge Cases

- **Namespace collision:** the transaction fails without changing another publisher or assigning a temporary public identity.
- **Developer Status disabled during review:** the submission remains in its current F04 review state; no automatic approval or deletion occurs.
- **Account email changed:** publisher ID and product ownership remain stable; provider identity changes require account recovery rules.
- **Account merge requested:** never merge automatically. Support records the decision, affected publisher IDs, entitlements, and ledger ownership before any migration.
- **Publisher transferred:** transfer requires an auditable explicit action, preserves release history, and rebinds future actions without rewriting past attribution.
- **Publisher suspended after earning:** pending and available balances remain recorded; withdrawal may be held pending the trust or legal decision.
- **Account deleted:** public personal contact data is removed or anonymized according to retention policy, while release, payment, tax, fraud, and ledger records remain as legally required.
- **No KYC before withdrawal:** the user can post and accrue, but the account cannot claim that a bank payout is ready.
- **Multiple hosts:** Developer Status is global to the publisher; each host component still has its own package, capability, compatibility, and release requirements.

## Privacy and Security

- Account-provider subject IDs are scoped and redacted from public projections.
- Developer Status changes produce an audit event with actor, prior state, new state, terms version, and timestamp.
- Publisher ownership checks happen before request bodies are read where the existing F04 authorization boundary requires it.
- Public pages never reveal account email, payout status, KYC state, bank details, internal restrictions, or private support records.
- Settings UI explains why an action is unavailable without exposing provider error payloads or reviewer evidence.

## Files

- `src/account-authorization.ts` — authenticated account and publisher ownership boundary.
- `src/publishing.ts` — Developer Status eligibility and publisher lifecycle integration.
- `src/domain.ts` — account, publisher, status, consent, and payout-link projections.
- `src/http.ts` — versioned account, developer-status, publisher, and safe error routes.
- `src/storage.ts` — scoped account/publisher persistence and audit records.
- `src/web/catalog.ts` and future account web modules — account settings and safe status presentation.
- `migrations/` — account-to-publisher ownership, consent, status, and provider-link fields when the durable schema is introduced.

## Implemented Service Boundary

The repository implementation keeps the account and publisher projections separate and exposes these private `/v1` routes through the existing Marketplace handler:

| Route | Method | Behavior |
|---|---|---|
| `/v1/account` | `GET` | Returns the authenticated account projection and owned publisher projection. |
| `/v1/account/developer-status` | `GET` | Returns the same safe current-status projection. |
| `/v1/account/developer-status` | `POST` | Enables or disables Developer Status with `action` and an `Idempotency-Key`. Enable validates public metadata, current terms, namespace, and signing enrollment. |
| `/v1/account/publisher` | `GET` | Reads the safe publisher projection. |
| `/v1/account/publisher` | `POST` | Creates the publisher through the Developer Status eligibility path. |
| `/v1/account/publisher` | `PUT` | Updates protected publisher metadata with ownership and idempotency checks. |
| `/v1/account/availability` | `GET` | Returns country/currency withdrawal availability without representing either value as verified identity or payout capability. |
| `/v1/account/audit` | `GET` | Returns account-scoped audit projections for the authenticated owner. |
| `/v1/account/merge` and `/v1/account/transfer` | `POST` | Records support-boundary requests without automatic identity or ownership changes. |
| `/v1/account` | `DELETE` | Records idempotent account removal while retaining publisher history. |

The memory store and SQL store share account, publisher profile, namespace reservation, idempotency, and scoped account-audit operations. `migrations/002_account_publisher_economy.sql` adds the durable tables and indexes. The development web fixture uses a visibly labelled bearer-token account provider; the production handler has no unauthenticated fallback and does not treat the fixture as live authentication.

## Dependencies

- `F04-A` — publisher and product domain models and privacy projections.
- `F04-B` — Developer Mode, publisher authorization, signing, submission, and release lifecycle.
- `F04-F` — account restriction, moderation, quarantine, and appeal decisions.
- `F05-J` — payout identity is linked only during withdrawal.
- Tosh account identity provider — authentication and account recovery.
- `../../../STYLES.md` — settings controls, status language, accessibility, and reduced motion.
