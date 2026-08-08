# F04-B — Tosh Marketplace Publishing System

F04-B defines how a developer turns a local widget project into a reviewed, signed, published Tosh Marketplace host component. It owns publisher access, package submission, validation, AI review, human escalation, release management, and publisher-facing operations. Host runtime execution and user permission remain host-owned.

## What We Build

- Tosh account and publisher identity checks bound to authenticated actor IDs.
- Developer Mode and public publishing boundaries that keep local unsigned development separate from public distribution.
- Publisher dashboard contracts for products, host components, widgets, compatibility, submissions, review reports, releases, appeals, and support communication.
- Bounded package submission with manifest, asset, source, capability, permission, digest, and signature validation.
- Two independent reviewer reports with versioned policy configuration and human escalation for disagreement or risk.
- Immutable release lifecycle with safe updates, prior-release preservation, quarantine, revocation, archival, and rollback signals.
- Publisher namespace protection, rate limits, signing-key rotation, audit records, and privacy-safe operational logs.

## Ownership and Boundary

`ToshMarketplace/` owns publisher identity binding, submission validation, review orchestration, release metadata, moderation decisions exposed through the marketplace service, and publisher-facing API contracts. The host owns final package verification, capability consent, installation, process lifecycle, rendering, runtime data, and local removal.

A marketplace approval is not permission to access user data. A publisher signature proves artifact identity, not safety or intent. The browser and reviewers never receive host runtime data, credentials, keychain values, or signing private keys.

## Developer Access

Local development may run without public marketplace approval when the host's Developer Mode explicitly permits an unsigned local package. Local packages remain local-only and never appear in the public catalog.

Public publishing requires:

- An authenticated Tosh account.
- Stable publisher identity and namespace ownership.
- Developer Mode eligibility and accepted publisher terms.
- Publisher contact, support, source, license, and privacy metadata where applicable.
- A stable signing identity managed outside source control.

The account authorizer authenticates the bearer identity before reading the request body, then binds the authenticated account ID to the requested publisher ID. Missing identity returns an authentication failure; publisher mismatch or inactive status returns an authorization failure. These checks never bypass package verification or host permissions.

## Publisher Dashboard

The private dashboard exposes authorized publisher data only:

- Account and publisher identity.
- Product creation and editing.
- Host component selection and compatibility review.
- Widget inventory and declared capability review.
- Package upload and validation results.
- Source repository, license, support, and privacy metadata.
- AI reviewer reports, scores, flags, and configuration identity.
- Human escalation and decision status.
- Release notes, version history, and immutable published releases.
- Reports, appeals, and support communication.

Editing a draft must never mutate a published product or release. Every public update creates a new immutable release version.

## Submission Package

A host-component submission may contain:

- Compiled bridge executable or signed bridge bundle.
- Bridge manifest.
- Widget definitions and schemas.
- Static preview images and required assets.
- Minimum host, SDK, and platform versions.
- Declared widget sizes and states.
- Capability and permission declarations with user-facing explanations.
- Release notes.
- Binary digest and publisher signature.
- Optional source repository URL, revision, and license metadata.

Source code is not executed from the package. Open-source products provide a repository link and license metadata instead of bundling source by default.

## Validation Pipeline

Validation happens before AI review and fails closed:

1. Authenticate the publisher and bind the publisher namespace.
2. Verify product, component, widget, and release IDs.
3. Decode and validate the manifest and declared schemas.
4. Check host, platform, and SDK compatibility.
5. Confirm required widget sizes, states, settings descriptors, and capability declarations.
6. Inspect package contents and reject unexpected source, credentials, agent notes, and unsafe paths.
7. Verify binary name and canonical SHA-256 digest.
8. Verify the publisher signature and signing identity.
9. Validate static images and metadata references.
10. Run isolated package and bridge smoke checks where the validation environment supports them.
11. Check capability and permission declarations.
12. Reject duplicate IDs, duplicate versions, malformed schemas, missing assets, and unsafe package paths.
13. Create a release candidate with an auditable validation summary.

A validation failure leaves the prior published release active and returns actionable private errors without exposing package internals publicly.

## AI Review and Human Escalation

Two independent reviewers evaluate each release. Each report records model identity, prompt/configuration revision, input artifact identifiers, timestamp, confidence, scores, reasoning, capability risk, suspected copying or trademark concerns, missing metadata, and a recommendation. Private user data never enters a review prompt.

Automatic publication eligibility requires:

- Automated validation has passed.
- Both configured score thresholds are met.
- Reviewer decisions agree within the configured tolerance.
- No security, malware, sensitive-capability, copyright, copying, privacy, or policy escalation flag exists.

Human review handles disagreement, sensitive or unusually broad capabilities, suspected copying or impersonation, malware/exploit/privacy findings, license disputes, abuse reports, appeals, and release-history concerns. A reviewer may approve, reject, request changes, quarantine, revoke, or escalate to legal/security support. Each decision records the reviewer, reason, evidence references, and affected release.

## Release Lifecycle

| State | Publisher behavior | Public/host behavior |
|---|---|---|
| Draft | Edit product and upload a candidate | Not visible and not installable |
| Validating | Wait for automated checks | Not visible and not installable |
| Under review | Read reviewer reports or answer escalation | Not installable |
| Approved | Publish through the release pipeline | Eligible to become public after final checks |
| Published | Monitor the release | Visible and installable only for compatible hosts |
| Rejected | Fix and resubmit | Previous published release remains active |
| Quarantined | Respond to incident or appeal | New installation is disabled; hosts receive a safety signal |
| Revoked | Replace or appeal | Release is no longer trusted |
| Archived | Stop promotion | Existing hosts follow the documented removal policy |
| Superseded | Continue release history | A newer release becomes the default |

## Versioning and Safety

A product has a release family, while each host component has its own compatibility and artifact version. Updating one host component does not require unrelated Tosh hosts to update. A signed package update is atomic from the host's perspective, and the host retains the previous verified release for rollback when policy permits.

The publishing system must never log signing keys, credentials, raw capability grants, or runtime user data. It must prevent publisher takeover, namespace collision, package overwrite, uncontrolled submission floods, and public exposure of private drafts. Audit records cover package, validation, reviewer, moderation, signing-key, and release decisions.

## Files

- `src/validation.ts` — package contents, source/secret rejection, manifest/schema checks, canonical digest, safe paths, and signature validation.
- `src/publishing.ts` — publisher access, product/component/widget registration, submission lifecycle, reviewer policy, human decisions, signing-key rotation, audit events, and rate limits.
- `src/storage.ts` — transaction-aware metadata and immutable artifact persistence.
- `src/postgres.ts` — environment-configured PostgreSQL adapter with scoped commit/rollback behavior.
- `src/object-storage.ts` — immutable content-addressed artifact adapter.
- `src/account-authorization.ts` — Tosh bearer identity and publisher authorization.
- `src/http.ts` — authenticated publisher submission and error-envelope boundary.
- `src/marketplace.test.ts` — submission, validation, signature, review, release, quarantine, and authorization contracts.
- `src/service-boundaries.test.ts` — adapter, authorization, bounded-request, duplicate, and rate-limit contracts.

## Dependencies

- `F04-A` — domain entities, compatibility, release states, public/private projections, and storage boundaries.
- Tosh account authorization — authenticated publisher identity.
- `../../../ToshSDK` and each host — package, manifest, capability, permission, and runtime contracts.
- `../../../STYLES.md` — publisher dashboard accessibility, motion, and safe status language.
- `../../../../NotchinTosh/features/F4-MArketplace/F04-B-publishing-system/DOCKS.md` — preserved behavioral reference only; implementation paths are adapted to this repository.
