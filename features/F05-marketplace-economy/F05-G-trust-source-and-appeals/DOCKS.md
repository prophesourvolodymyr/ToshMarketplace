# F05-G — Trust, Source, Moderation, and Appeals for the Economy

F05-G connects F04 trust, source, moderation, and appeal decisions to publisher earnings without turning financial allocation into an opaque punishment system. F04 remains authoritative for publication safety; F05 defines when a release is eligible for future attribution, when money is held, and how later corrections are recorded.

## What We Build

- Revenue eligibility tied to immutable published release state.
- Safe treatment of draft, rejected, quarantined, revoked, archived, and superseded releases.
- Source, license, attribution, originality, and derivative-product signals in publisher earnings context.
- Financial holds and adjustments for security, fraud, abuse, copyright, license, or policy investigations.
- Publisher appeals that preserve prior calculation history and explain the effect on future and prior periods.
- Separation between ordinary ratings/reviews and urgent safety/moderation reports.
- Public-safe explanations that never expose reviewer prompts, reporters, private usage, or KYC data.

## Release Eligibility

A product earns attribution only when the referenced release is:

- published through the F04 lifecycle;
- compatible with the subscriber’s host and plan;
- not quarantined, revoked, or otherwise excluded by current trust policy;
- associated with a publisher whose account and namespace are not blocked from earning;
- backed by a valid release identity and calculation-period policy.

A draft, validating, under-review, rejected, or non-public release earns no units. A previously valid release can retain historical allocation lines if a later action changes future eligibility; the service does not rewrite closed periods merely because the catalog state changed.

## Trust and Financial States

| Trust state | New usage units | Open period | Closed period |
|---|---|---|---|
| Published and eligible | Accepted subject to usage rules | Included | Included in normal calculation |
| Under review after a report | May be held if policy requires | Held or marked review-dependent | Adjustment may be appended after decision |
| Quarantined | No new units after effective timestamp | Affected units held for review | Historical lines remain; correction can append an adjustment |
| Revoked for safety | No new units | Held and escalated | Historical payout follows policy/legal decision; no silent deletion |
| Archived/superseded | Existing eligible use can close | Included until effective eligibility end | Historical lines remain immutable |
| Publisher suspended | No new attribution | Held or excluded according to decision | Existing statements remain auditable and may be adjusted only by explicit decision |
| Source/license dispute | Hold affected release or publisher only | Review-dependent | Adjustment references the decision and evidence category |
| Appeal successful | Eligibility resumes for the new decision scope | Recalculation creates a new calculation/adjustment record | Prior lines remain; correction is additive |

A security or legal hold can delay withdrawal of an otherwise available balance. The dashboard shows a safe reason category and appeal/support path without exposing investigative evidence.

## Source and License Requirements

A product that declares open-source or derivative status must retain repository URL, source revision, license identifier, attribution, and contribution/reproducibility metadata where supplied. A binary cannot claim original ownership while reusing another publisher’s namespace, signature, branding, or release identity.

Revenue eligibility does not excuse license obligations. A suspected license violation can hold a release’s future units and withdrawals while F04-G/F04-F resolve the matter. The service stores evidence references and decisions, not arbitrary source files in the public browser.

## Appeals

A publisher appeal contains:

- product, host component, release, and affected period references;
- requested outcome;
- correction, source/license evidence, capability explanation, or fraud response;
- the account and publisher actor;
- timestamp and policy version.

An appeal does not automatically restore public availability or release a held balance. A successful decision emits a new state transition or correction event and describes whether it affects future attribution, open periods, closed statements, or withdrawals.

## Community Signals

Ratings and ordinary reviews may describe usefulness but never directly create earnings units. Safety reports, malware reports, privacy complaints, capability misuse, and security issues use the F04 urgent moderation path. Public pages may show aggregate trust signals without exposing reporter identity, exact usage, account IDs, or financial holds.

## Fraud and Manipulation

Trust systems may flag:

- repeated synthetic account activity;
- automated launches or action loops;
- coordinated favorite selection;
- impossible usage rates;
- publisher-created usage that is not a real entitled subscriber action;
- release/version identity manipulation;
- copied packages, branding, or source metadata;
- attempts to route multiple publishers through one unauthorized identity.

A fraud flag can hold units or withdrawals while preserving raw evidence in restricted operational storage. The public projection only exposes a safe status and an appeal/support route.

## Files

- `src/publishing.ts` — release, review, moderation, and publisher state.
- `src/catalog.ts` — public exclusion of unsafe or ineligible releases.
- `src/ledger.ts` — hold, adjustment, and correction entries.
- `src/engagement.ts` — eligibility filtering for usage aggregates.
- `src/http.ts` — safe publisher, appeal, and earnings status projections.
- `src/storage.ts` — immutable decision, evidence-reference, and audit persistence.

## Dependencies

- `F04-F` — review, moderation, quarantine, revocation, takedown, and appeals.
- `F04-G` — source/license, attribution, ratings, reviews, and community separation.
- `F04-A/F04-B` — product, publisher, release, and submission lifecycle.
- `F05-K` — attribution eligibility and ledger adjustments.
- `F05-L` — fraud, reserve, dispute, tax, and compliance operations.
