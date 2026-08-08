# F04-F — Tosh Marketplace Trust, Review, and Operations

F04-F owns the marketplace trust and operational lifecycle that keeps published products useful, original, safe, and recoverable. It covers automated gates, reviewer policy, human escalation, user reports, moderation, quarantine, takedown, appeals, release response, and audit boundaries. It does not replace host-side permission or runtime safety decisions.

## What We Build

- Automated trust gates before public release eligibility.
- Versioned two-reviewer policy and evidence records.
- Human escalation for disagreement, sensitive capability, copying, security, privacy, license, abuse, and appeal cases.
- User safety reports separated from ordinary ratings and reviews.
- Quarantine, revocation, takedown, rollback signaling, and recovery workflows.
- Publisher appeals with evidence and recorded decisions.
- Operational audit records, privacy-safe logs, key and credential handling, and outage behavior.
- Public/private projections that reveal enough safe explanation without exposing investigations, reporters, credentials, or runtime data.

## Trust Principles

- Local development is open; public distribution is verified.
- A marketplace listing is not permission to access user data.
- A publisher signature proves artifact identity, not good intent.
- AI review assists publication decisions but cannot remove user consent.
- Every public release is traceable to publisher, artifact digest, review configuration, and decision records.
- A security response can disable or revoke one release without corrupting unrelated products.
- Users can report problems and hosts can remove or disable affected components safely.

## Automated Gates

Before reviewer prompts receive a release, the service evaluates:

- Identity and namespace ownership.
- Manifest and schema validity.
- Host, SDK, and platform compatibility.
- Package contents, safe paths, source and credential rejection.
- Binary digest and publisher signature.
- Static asset and metadata validity.
- Capability and permission declarations.
- Resource and package-size limits.
- Isolated bridge startup and handshake behavior when available.
- Render-tree and declared-action bounds.
- Dependency, malware, license, and source metadata checks where supported.

A failed gate produces an actionable private report and prevents the broken release from becoming publicly installable.

## Two-Reviewer Policy

Two independent reviewers evaluate each public submission. Their prompts, model identities, configuration revisions, timestamps, input artifact references, scores, reasoning, flags, confidence, and recommendations are versioned. Reviewers assess usefulness, quality, Tosh UX integration, originality, settings/permission clarity, privacy/security risk, and missing metadata.

The automatic path requires validation success, configured score thresholds, reviewer agreement within policy tolerance, and no escalation flag. Thresholds are policy configuration, not client constants. Review evidence is immutable after creation and excludes private user runtime data.

## Human Escalation

Human review is required when:

- Reviewers disagree.
- Capabilities are sensitive, unusually broad, or insufficiently explained.
- Copying, impersonation, trademark, license, or source concerns appear.
- Malware, exploit, privacy, sandbox, or resource findings appear.
- A user reports real harm or a publisher appeals a decision.
- Publisher or release history indicates repeated violations.
- Automated policy marks the case urgent.

A human may approve, request changes, reject, quarantine, revoke, dismiss, or escalate to legal/security response. Each decision records the actor, reason, evidence references, affected release, and next allowed transition.

## Reports and Moderation

Users can report malware or suspicious behavior, unexpected data collection, copyright or trademark problems, broken or misleading listings, abuse, capability misuse, and security vulnerabilities. Reports identify the product, host component, release, and optional widget without exposing reporter identity to publishers except where policy requires it.

Moderation states are `open`, `triaged`, `requesting-publisher-response`, `monitoring`, `resolved`, `quarantined`, `revoked`, and `dismissed`. Reports are rate-limited and retained as auditable operational records.

Ratings and ordinary reviews are never a substitute for urgent safety reports. Community feedback belongs to F04-G; this feature owns the safety and moderation route that can act on it.

## Quarantine, Takedown, and Recovery

Quarantine disables new installation immediately. Existing hosts receive a severity-appropriate signal:

- Warn and keep running for low-risk metadata issues.
- Disable the affected widget for capability or behavior violations.
- Disable the whole component for security or malware concerns.
- Roll back to the last trusted release when available.
- Remove the artifact when continued execution is unsafe.

Takedown preserves audit history and gives publishers and users enough explanation to act without exposing sensitive investigation details. Revocation prevents future trust in the release and signing identity according to policy. Recovery never silently rewrites prior release history.

## Publisher Appeals

A publisher can appeal rejection, quarantine, or takedown with the release/product ID, claimed correction, evidence, updated source or license information, capability justification, and requested outcome. An appeal does not automatically reactivate a release. A successful appeal records a new decision or requires a new release candidate.

## Operational Security and Failure Behavior

- Signing keys never enter browser responses or AI prompts.
- Publisher credentials and OAuth tokens are redacted from logs.
- Review prompts never contain runtime user data.
- Artifact downloads remain immutable and digest-addressable.
- Prior trusted releases remain available for rollback while policy permits.
- Revoked signing identities cannot publish future releases.
- Administrative actions require strong authentication and audit records.
- Service, metadata, or CDN outages do not remove already verified local components from a host.
- Public failure copy identifies unavailable service state without exposing private reports or raw exceptions.

## Data and Service Boundary

```text
Submission → automated gates → reviewer evidence
                         ├── eligible publication
                         └── escalation/moderation queue
                                               ├── approve/release
                                               ├── reject/request changes
                                               ├── quarantine/revoke
                                               └── appeal/recovery record
```

F04-F consumes F04-A/B release and publisher models. It emits versioned moderation, review, quarantine, and audit state for publisher dashboards, public-safe product context, and host safety handoff. Host clients remain responsible for interpreting safety signals and protecting local runtime state.

## Files

- `src/validation.ts` — automated package and metadata gates.
- `src/publishing.ts` — reviewer policy, decisions, signing-key lifecycle, moderation state, audit events, and rate limits.
- `src/catalog.ts` — public exclusion of quarantined, revoked, private, and unsafe release projections.
- `src/storage.ts` — durable metadata, release history, and audit record boundaries.
- `src/http.ts` — authenticated publisher, review, moderation, appeal, and safe public response envelopes.
- `src/marketplace.test.ts` — deterministic reviewer, quarantine, release, privacy, and lifecycle contracts.
- `src/service-boundaries.test.ts` — authorization, bounded requests, storage atomicity, and adapter contracts.

## Dependencies

- `F04-A` — domain, compatibility, release states, privacy projections, and immutable persistence.
- `F04-B` — submission and publisher lifecycle that produces review candidates.
- `../../../ToshSDK` and host apps — versioned package, capability, permission, and safety-signal contracts.
- `../../../STYLES.md` — safe status, error, accessibility, and human-escalation language.
- `../../../../NotchinTosh/features/F4-MArketplace/F04-F-trust-review-and-operations/DOCKS.md` — preserved behavioral reference only; service ownership is adapted to this repository.
