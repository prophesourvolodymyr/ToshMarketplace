# Phase 1 of F05-A + F05-B — Account and Publisher Dashboard

## Features Included
- F05-A — Tosh Account and Developer Status
- F05-B — Publisher Dashboard and Earnings Surface

Both features must be implemented in this phase and reported separately for human verification. F05-A is built first inside the same phase because F05-B consumes its account, Developer Status, publisher ownership, and authorization contracts.

## Context
`ToshMarketplace/` already owns the verified F04 marketplace service, public catalog, publishing boundary, and anonymous web catalog. This phase adds the authenticated Tosh account boundary, free Developer Status, publisher profile management, and the private publisher dashboard. The current Marketplace web preview is fixture-backed and is not a production account, billing, earnings, or payout integration.

The later F05-J, F05-K, and F05-M features are not part of this phase. Implement the typed boundaries and deterministic local projections that F05-B needs to render and test safe earnings and withdrawal states, but do not implement Stripe Connect, the production engagement ledger, or the final statement/withdrawal feature as a second copy. Never present a memory adapter as a live provider.

## What You Need to Read First
- `DOCKS.md`
- `ECOSYSTEM.md`
- `CYCLES.md`
- `STYLES.md`
- `features/DOCKS.md`
- `features/F04-marketplace/DOCKS.md`
- `features/F04-marketplace/F04-A-marketplace-core/DOCKS.md`
- `features/F04-marketplace/F04-B-publishing-system/DOCKS.md`
- `features/F04-marketplace/F04-C-web-marketplace/DOCKS.md`
- `features/F04-marketplace/F04-F-trust-review-and-operations/DOCKS.md`
- `features/F04-marketplace/F04-G-open-source-and-community/DOCKS.md`
- `features/F05-marketplace-economy/DOCKS.md`
- `features/F05-marketplace-economy/F05-A-tosh-account-and-developer-status/DOCKS.md`
- `features/F05-marketplace-economy/F05-B-publisher-dashboard-and-earnings/DOCKS.md`
- `../STYLES.md`
- `../DOCKS.md`
- `../ECOSYSTEM.md`
- `../NotchinTosh/STYLES.md` — read-only native style reference
- `package.json`
- `tsconfig.json`
- `src/domain.ts`
- `src/account-authorization.ts`
- `src/http.ts`
- `src/storage.ts`
- `src/postgres.ts`
- `src/publishing.ts`
- `src/validation.ts`
- `src/catalog.ts`
- `src/web/catalog.ts`
- `src/web/catalog.css`
- `src/web/dev-fixture.ts`
- `src/web/dev-server.ts`
- `src/marketplace.test.ts`
- `src/service-boundaries.test.ts`
- `src/web/catalog.test.ts`
- `skill://frontend-design`
- `skill://apple-design`

## What Happened Last Session
The Marketplace style authority was documented for web and native surfaces. `STYLES.md` now defines system typography, semantic tokens, product/detail hierarchy, responsive behavior, widget preview rules, category motion, accessibility, and financial/status language. F04 and F05 documentation points back to that authority. The public web fixture and native Marketplace preview were launched and handed to the human for review; no F05 account or publisher runtime implementation exists yet.

The existing F04 service and public catalog are dependencies, not targets for a rewrite. Preserve their public response envelopes, publishing authorization semantics, validation/signing behavior, immutable release behavior, and public privacy boundary. Do not import or serve files from `../NotchinTosh/marketplace/`; it is a read-only behavioral reference. Do not modify the native Swift client in this phase; the native Marketplace client and host handoff belong to F05-E.

## What to Build

### 1. Establish the F05-A account domain boundary

Implement a stable account model separate from the publisher model and from any Stripe connected account. The account boundary must support:

- Authenticated Tosh account identity with a stable account ID.
- Account lifecycle states required by F05-A: signed out, signed in, restricted, suspended, and removed.
- Developer Status states required by F05-A: off, enabling, enabled, restricted, suspended, disabled by the owner, and provider unavailable.
- Stable publisher ownership, publisher namespace, display name, support contact, source/license defaults, terms version, terms acceptance timestamp, and signing enrollment reference.
- Self-declared country and preferred payout currency for availability messaging only. These values are not KYC and must never be represented as verified identity or payout capability.
- Redacted provider subject projections and safe failure references only. Do not store passwords, raw identity-provider tokens, Stripe secret keys, KYC documents, bank account numbers, payment methods, or raw provider payloads.
- Audit records for account, Developer Status, namespace, terms, publisher, restriction, suspension, removal, recovery, and transfer changes. Each event records actor, prior state, new state, terms/policy version where applicable, timestamp, and a safe reason category.

Keep these identities distinct:

- Tosh account identity authenticates the actor.
- Publisher identity owns a public namespace and products.
- Publisher authorization decides which publisher the actor may change.
- Stripe connected account, when later created by F05-J, is only a payout identity.

Do not infer one identity, status, or capability from another.

### 2. Extend storage and authorization safely

Extend the existing storage boundary rather than adding an unrelated persistence system.

Implement the smallest complete storage operations needed for:

- Get and save account projections.
- Get and save publisher ownership and Developer Status.
- Transactionally reserve a unique publisher namespace.
- Store and resolve idempotency keys for account and publisher mutations.
- Append and list scoped audit events.
- Read F04 products, components, releases, submissions, review projections, trust states, and source/license projections for the publisher dashboard.
- Read deterministic earnings, statement, and withdrawal projections through explicit typed interfaces.

The memory store must be complete and deterministic for local development and tests. If the existing PostgreSQL adapter is the supported durable path, add the required schema/migration and transaction behavior using its conventions. Do not silently claim live PostgreSQL behavior when only the memory adapter is exercised.

Update authorization so that:

- Missing authentication returns a safe `401`.
- Authenticated access to another publisher returns a safe `403`.
- Removed, suspended, restricted, or disabled publishers receive the documented safe capability response.
- Ownership is checked before reading sensitive mutation bodies wherever the existing F04 boundary requires it.
- The actor ID comes from the authenticated provider, never from a request body, query parameter, or browser-only value.
- Repeating a mutation with the same idempotency key returns the original result and does not create a duplicate publisher, audit event, status transition, withdrawal request, or statement.

Run LSP references before changing any exported type, method, interface, or route helper. Migrate every caller; leave no compatibility alias or dead duplicate path.

### 3. Add authenticated F05-A API contracts

Follow the existing versioned `/v1` route and error-envelope conventions. Use explicit request and response types. The exact final route names must be recorded in the implementation documentation, but the phase must provide equivalent behavior for these resources:

- Current authenticated account projection.
- Developer Status read and idempotent enable/disable mutation.
- Publisher profile read and create/update mutation.
- Safe account/publisher status and restriction explanations.
- Safe country/currency withdrawal-availability projection without claiming verification.
- Publisher-owned product, component, release, submission, review, source/license, and capability projections needed by F05-B.

Required API behavior:

- Public catalog routes remain anonymous and unchanged.
- Private account and publisher routes require the Tosh account provider.
- Namespace reservation is transactional and reports a conflict without changing existing ownership.
- Missing display name, support contact, namespace, terms, or signing enrollment returns a stable validation error.
- Developer Status cannot be enabled without authentication, a unique namespace, valid public metadata, current publisher terms, and an external signing-enrollment path.
- Developer Status does not require Tosh+, Tosh++, KYC, a bank account, Stripe Connect, or a paid plan.
- Disabling Developer Status blocks new submissions and protected publisher edits but does not silently unpublish, delete, or rewrite existing releases.
- Provider timeout keeps the last safe local state visible and returns a stale/provider-unavailable state rather than an inferred destructive transition.
- Safe errors never expose provider payloads, reviewer prompts, account email, private support records, KYC state, bank details, or internal security decisions.

### 4. Build F05-A web account and publisher setup surfaces

Extend the existing web serving seam without replacing the public catalog. Use the documented Marketplace style extension and the existing system font stack.

Provide a browser-reachable authenticated account/settings experience with:

- Signed-out state that keeps public discovery readable and explains that account access is required for private actions.
- Signed-in state showing safe account identity and current Developer Status.
- Developer Status off state with a clear enable action and explanation of free local development versus public publishing.
- Enabling state with disabled duplicate submission controls, stable pending copy, and retry-safe behavior.
- Enabled state with publisher namespace, display name, support contact, terms version, signing enrollment status, and links to the publisher workspace.
- Restricted, suspended, removed, and provider-unavailable states with safe explanations and support/recovery/appeal paths where allowed.
- Publisher setup validation for namespace collisions, invalid metadata, missing terms, and unavailable provider state.
- Account controls that do not display secrets, KYC, bank, payment, raw provider, or private reviewer data.
- Keyboard, focus, screen-reader, narrow-layout, reduced-motion, and visible status behavior.

Use a deterministic memory account provider in the development fixture only. It must be visibly identified as a local fixture, must not be accepted as production authentication, and must not create an insecure unauthenticated fallback in the production handler.

### 5. Build F05-B private publisher dashboard and earnings surface

Implement the private publisher workspace as a real web/API surface consuming F04 private projections and F05-A ownership. Keep the existing Marketplace rail, system typography, semantic tokens, product/detail hierarchy, and safe status language.

The workspace must provide these distinct areas:

1. **Publisher header**
   - Account display name.
   - Developer Status.
   - Publisher status.
   - Support action.
   - Safe restriction/provider explanation.

2. **Products and releases**
   - Draft.
   - Validating.
   - Under review.
   - Published and eligible.
   - Quarantined.
   - Revoked.
   - Archived.
   - Superseded.
   - Product metadata, host components, widgets, supported sizes, public previews, source/license metadata, capability summaries, release version, and safe F04 review state.
   - No private reviewer prompts, artifact internals, package paths, signing material, or raw submission payloads.

3. **Earnings overview**
   - Tosh+ or Tosh++ plan projection.
   - Period start and end.
   - Period status: open, calculating, closed, adjustment-open, or locked.
   - Net distributable receipts within the permitted statement scope.
   - Versioned pool rate and policy version.
   - Qualified aggregate units and denominator.
   - Favorite boost units shown separately from base units.
   - Per-product/release allocation amount.
   - Reserve amount and adjustment amount with safe reason category.
   - Pending, available, paid, negative, held, and frozen balances.
   - No customer identity, exact activity, host runtime data, raw usage events, or other publisher allocations.

4. **Statements**
   - One immutable statement per closed plan period.
   - Calculation-policy version.
   - Period and plan.
   - Allocation lines.
   - Reserve and adjustment lines.
   - Available/pending/paid distinction.
   - Browser-readable representation and a safe downloadable representation if supported by the existing web seam.
   - Stable statement identity and provider references without raw provider objects.

5. **Withdrawal**
   - Amount cannot exceed the available ledger balance.
   - No Tosh payout threshold is invented; provider minimums, fees, currency constraints, and risk holds remain explicit.
   - Country/currency availability is visible before request.
   - Requested amount, disclosed costs when known, included periods/adjustments, verification requirement, and frozen-request state are shown before confirmation.
   - Hosted onboarding is represented as an external navigation boundary, never as an embedded fake KYC form.
   - Request idempotency prevents duplicate transfers after refresh or retry.
   - States include not requested, country unavailable, onboarding required, onboarding pending, verification failed, payout capability unavailable, transfer pending, paid, failed/retryable, held, reversed, and canceled.
   - The local development adapter must state that no real payout was created.

6. **Publisher settings**
   - Publisher contact.
   - Source/license defaults.
   - Terms versions.
   - Favorite-app policy explanation.
   - Account and Developer Status controls.
   - Safe support and appeal links.

F05-B must consume typed projection/provider interfaces. If F05-J, F05-K, or F05-M contracts are absent from the source tree, create only the minimal documented interface and a complete deterministic memory implementation for local development and contract testing. Do not implement Stripe provider behavior, production ledger calculation, or a second final statement/withdrawal system in this phase. Clearly label the adapter boundary and local fixture behavior in the UI and final report.

### 6. Implement every required F05-A and F05-B state

Create deterministic fixtures and renderable state transitions for all states below. Every state needs a safe user explanation, a next action where one exists, preserved route/search/selected-tab context, and a test that would fail if the state regressed.

**F05-A account and Developer Status states:**

- Signed out.
- Signed in with Developer Status off.
- Enabling.
- Enabled.
- Restricted.
- Suspended.
- Removed.
- Provider unavailable.
- Namespace collision.
- Terms acceptance failure.
- Signing enrollment unavailable.
- Account recovery or provider identity changed.
- Account merge requested and explicitly refused as an automatic operation.
- Publisher transfer pending or completed through an auditable explicit boundary.
- Account deletion with retained audit/release/ledger records according to policy.
- Developer Status disabled during an existing F04 review.
- Multiple host components under one global Developer Status.

**F05-B dashboard states:**

- Private route signed out.
- Account with Developer Status off.
- Enabled account with no product.
- Product draft.
- Submission validating.
- Submission under review.
- Published product.
- Quarantined product.
- Revoked product.
- Archived or superseded product.
- No earnings.
- Period open and provisional.
- Period calculating.
- Period closed and immutable.
- Adjustment-open.
- Locked period.
- Verification required.
- Verification pending.
- Verification failed.
- Country unavailable.
- Currency unavailable.
- Payout capability unavailable.
- Withdrawal pending.
- Withdrawal paid.
- Withdrawal failed and retryable.
- Withdrawal held.
- Withdrawal reversed.
- Withdrawal canceled.
- Service unavailable or offline with cached safe statement content.
- Reduced motion.
- Narrow viewport.
- Keyboard and screen-reader navigation.

### 7. Preserve F04 and privacy boundaries

Do not change the meaning of existing F04 public or publishing contracts. Do not expose:

- Account email or provider claims.
- Passwords or raw identity tokens.
- Stripe secret keys, client secrets, raw Stripe objects, or webhook payloads.
- KYC documents, bank details, payment methods, or tax documents.
- Private reviewer prompts, reviewer evidence, or raw moderation data.
- Artifact filesystem paths, package URLs, signatures, public keys, or runtime user data.
- Customer identity, exact activity, raw engagement events, host runtime payloads, or other publishers’ allocations.

Use text, iconography, and labels in addition to color for every status. Preserve the Marketplace style contract and reduced-motion rules. Do not modify `../NotchinTosh` source files in this phase.

## Files to Create/Modify

Inspect the current tree before editing and keep the final list evidence-based. Expected boundaries are:

- create or modify: `src/domain.ts` — account, Developer Status, publisher projection, dashboard, earnings, statement, withdrawal, and safe status types
- create or modify: `src/account-authorization.ts` — authenticated account identity and ownership boundary
- create or modify: `src/storage.ts` — account, namespace, idempotency, audit, and private projection persistence
- create or modify: `src/postgres.ts` and `migrations/` — only if the existing durable adapter requires the F05 schema
- create or modify: `src/http.ts` — authenticated F05-A and F05-B API routes and safe errors
- create or modify: `src/publishing.ts` — Developer Status eligibility integration without changing F04 release semantics
- create: `src/account.ts` or the repository-equivalent account service module
- create: `src/publisher-dashboard.ts` or the repository-equivalent dashboard projection module
- create: `src/earnings-projections.ts` or the repository-equivalent typed deterministic projection boundary
- create: `src/withdrawal-boundary.ts` or the repository-equivalent deferred withdrawal adapter boundary, only if no existing F05-J contract is present
- create or modify: `src/web/` account/settings and private publisher workspace modules
- create or modify: `src/web/catalog.ts` — only for additive account rail/navigation integration
- create or modify: `src/web/catalog.css` or shared private styles — Marketplace-consistent account/dashboard/status/table styles
- create or modify: `src/web/dev-fixture.ts` and `src/web/dev-server.ts` — deterministic local account and projection fixtures only
- create: focused account, authorization, publisher dashboard, earnings, withdrawal-boundary, API, and web tests
- modify: `package.json` only for justified scripts or dependencies
- modify: `bun.lock` only if dependencies genuinely change
- modify: `features/F05-marketplace-economy/F05-A-tosh-account-and-developer-status/DOCKS.md` with implementation facts and final route/state decisions, without todos or verification checklists
- modify: `features/F05-marketplace-economy/F05-B-publisher-dashboard-and-earnings/DOCKS.md` with implementation facts and final route/state decisions, without todos or verification checklists
- modify: `CYCLES.md` by marking F05-A and F05-B implementation items complete only after all verification below passes

Do not create README files, changelogs, source-directory documentation, IDE task files, or a parallel settings model. Do not modify `../NotchinTosh` source code, F05-C through F05-M implementation, or production Stripe/account infrastructure.

## Run It Before You Finish — REQUIRED

The implementation is not complete after compilation or unit tests. Run the actual target and exercise it end to end.

1. From `ToshMarketplace/`, run `bun install --frozen-lockfile` if package files or the lockfile changed.
2. Run `bun run typecheck`.
3. Run the focused F05 account/dashboard tests and record the exact count.
4. Run the full `bun test` suite and record the exact total and zero failures.
5. Start the fixture-backed web service with the repository process tool using `PORT=3000 bun run web`. Do not use a fake screenshot or only render strings in a test.
6. Open the real browser surface at desktop size `1440x1000` and narrow size `390x844`.
7. Exercise the complete browser review path in the checklist below.
8. If a host-facing contract file is changed despite the scope rule, run the relevant Swift package checks and record the exact result; otherwise do not claim native F05 implementation.
9. Stop only after fixing failures found during the run. Leave the running target accessible for human review when the environment permits.

## Complete Human Review Checklist — REQUIRED

The finishing report must list each item separately with the exact route, fixture, action, and observed result. Do not write “all states checked” without enumerating the states.

### F05-A account and Developer Status

- Anonymous public catalog still opens without an account.
- Anonymous request to every private account route redirects or returns the documented safe account-required response.
- Anonymous private-route response does not reveal whether an account or publisher exists.
- Signed-in account projection shows only safe account fields.
- Developer Status off state explains free local development and the requirement for public publishing.
- Enable request enters a stable enabling state.
- Enable retry with the same idempotency key returns one result and creates no duplicate publisher or audit event.
- Namespace collision returns a conflict and leaves existing ownership unchanged.
- Invalid namespace is rejected with a field-level safe validation message.
- Missing display name is rejected safely.
- Missing support contact is rejected safely.
- Missing or stale publisher terms are rejected safely.
- Missing signing enrollment is explained without exposing key material.
- Successful enable creates one stable publisher namespace.
- Enabled state exposes publisher setup and dashboard navigation.
- Disable Developer Status blocks new publisher mutations.
- Disable does not unpublish or delete existing releases.
- Disable during F04 review preserves the review state.
- Restricted account shows safe restriction copy and allowed support/appeal actions.
- Suspended account blocks publishing and withdrawal mutations while preserving safe support/export access where documented.
- Removed account preserves auditable release and ledger references without exposing private details.
- Provider timeout keeps the last safe state and displays stale/provider-unavailable copy.
- Account email/provider identity change does not change publisher ID.
- Account merge request does not merge automatically.
- Publisher transfer requires an explicit auditable boundary.
- Account deletion follows retention behavior and never silently rewrites ownership history.
- Multiple host components remain under one global Developer Status while preserving host-specific F04 validation.
- Every account mutation records a scoped audit event with actor, old state, new state, reason category, and timestamp.
- Cross-account access returns `403` without reading or exposing another publisher’s private data.
- Request-body actor identity is ignored.
- Account, publisher, provider, KYC, bank, and support secrets never appear in public HTML, JSON, logs, or browser storage.

### F05-B publisher dashboard

- Signed-out private dashboard route is safe and does not leak publisher existence.
- Developer Status off dashboard shows enable action and no false publisher data.
- Enabled account with no product shows an empty product state and draft/local-development actions.
- Draft product state shows editable metadata separately from release state.
- Validating submission state shows stable progress and safe validation summary.
- Under-review state does not expose reviewer prompts or artifact internals.
- Published state shows public release, compatibility, preview, and earnings eligibility.
- Quarantined state shows safe status, safe reason, appeal path, and earnings hold/adjustment state.
- Revoked state shows safe status and prevents unsafe new actions.
- Archived and superseded states remain readable and distinct.
- F04 product, component, widget, release, source/license, capability, and review projections are scoped to the authenticated publisher.
- Product data does not expose package paths, signatures, artifact URLs, private fields, or runtime data.
- No-earnings state explains why no allocation exists without promising payment.
- Open period marks values as provisional and prevents withdrawal of provisional values.
- Calculating period disables calculation-input mutations and retains the selected route/tab.
- Closed period shows immutable policy version, allocation lines, reserve, and adjustments.
- Adjustment-open period displays safe correction state without mutating prior closed lines.
- Locked period is read-only.
- Tosh+ and Tosh++ plan context is labeled and never inferred from a product name.
- Qualified units and denominator are visible only as aggregate accounting data.
- Favorite-app boost units are separated from base units.
- Product allocation lines are reproducible from the displayed safe inputs.
- No customer identity, exact activity, raw usage event, or other publisher allocation is visible.
- Statement list contains one immutable statement per closed period.
- Statement detail shows period, plan, policy version, allocation lines, reserve, adjustments, and balance distinctions.
- Statement download/browser representation contains no private provider or customer data.
- Withdrawal amount greater than available balance is rejected.
- Zero or invalid withdrawal amount is rejected.
- Country unavailable state blocks request with a clear explanation.
- Currency unavailable state blocks request with a clear explanation.
- Provider minimums, fees, and risk holds are visible when applicable.
- Verification-required state opens a clearly marked external hosted-onboarding boundary.
- Tosh never renders a fake KYC form or collects bank details in its own UI.
- Verification pending preserves the frozen withdrawal request.
- Verification failed gives provider-independent remediation copy and preserves the request.
- Payout capability unavailable is distinct from country unavailable.
- Transfer-pending state cannot be duplicated by refresh or retry.
- Paid state shows safe date, amount, currency, and provider reference.
- Failed/retryable state preserves the ledger and exposes only a safe retry/support path.
- Held, reversed, and canceled states preserve immutable history.
- Local memory withdrawal adapter is labeled as a preview and never claims to have created a real transfer.
- Dashboard service-unavailable/offline state keeps safe cached statements when available and disables destructive/payout actions.
- Balance changes use a concise non-sensitive accessible live region.
- Tables retain headers and remain usable on narrow layouts.
- Favorite-app selection exposes the selected product and effective period to assistive technology.
- Loading skeletons preserve layout and do not shimmer under reduced motion.
- Reduced motion removes transforms/stagger while preserving direct state replacement and focus.
- Keyboard navigation reaches every dashboard tab, table, action, statement, and withdrawal control.
- Focus remains visible after route changes and asynchronous updates.
- Desktop and narrow layouts do not create page-level horizontal overflow.
- Browser refresh preserves or safely reconstructs the current private route and selected context.

### Security and contract checks

- Existing F04 public catalog tests remain green.
- Existing F04 publishing, validation, signing, immutable-release, authorization, and rate-limit behavior remains green.
- Public responses remain free of account, payout, KYC, bank, raw provider, reviewer, artifact, signing, and runtime data.
- Private responses are scoped to the authenticated publisher.
- All mutation routes use authenticated actor identity and explicit ownership checks.
- Idempotency keys prevent duplicate namespace reservations, status changes, audit records, statements, and withdrawal requests.
- Safe errors do not echo provider payloads or sensitive request bodies.
- No credential, secret, `.env` value, package archive, generated artifact, or sibling repository file is read into the target runtime.
- No production claim is made for Tosh account, PostgreSQL, Stripe Billing, Stripe Connect, object storage, deployment, or tax behavior unless that adapter was actually exercised.

## Human Verification Handoff — REQUIRED

The final response must list these implementation items separately and state that each is ready for human verification. Never claim that the human verified any item.

- F05-A account identity and lifecycle projection.
- F05-A Developer Status enable/disable state machine.
- F05-A publisher namespace reservation and profile setup.
- F05-A account/provider ownership and authorization boundary.
- F05-A idempotency, audit events, restriction, suspension, removal, recovery, and transfer rules.
- F05-A safe account API routes and error responses.
- F05-A web account and Developer Status settings surface.
- F05-B private publisher workspace shell and navigation.
- F05-B F04 product/release/review/source/license/capability projections.
- F05-B product lifecycle states.
- F05-B earnings overview and aggregate privacy boundary.
- F05-B immutable statement projection and browser/download representation.
- F05-B deferred withdrawal boundary and deterministic local adapter.
- F05-B withdrawal states, idempotency, and safe provider handoff copy.
- F05-B responsive, keyboard, screen-reader, focus, and reduced-motion behavior.
- F05-A and F05-B deterministic tests and full regression suite.
- F05-A and F05-B running browser walkthrough with desktop and narrow viewport evidence.
- F05-A and F05-B documentation updates and separate `CYCLES.md` implementation entries.

## Agent Rules (Mandatory — DO NOT SKIP)

1. **NO SUB-AGENTS:** Do not spawn sub-agents. Do all work yourself in this session.
2. **READ BEFORE EDITING:** Read every listed DOCKS file and inspect existing symbols before changing them.
3. **RUN LSP REFERENCES:** Run LSP references before modifying exported types, interfaces, functions, or route helpers. Migrate all callers without aliases or deprecated paths.
4. **COMMIT AFTER DONE:** Commit the completed F05-A and F05-B implementation with a clear message after verification.
5. **UPDATE CYCLES.md:** Mark F05-A and F05-B implementation items separately and only after the complete run and review checklist pass. This records implementation, not human verification.
6. **NO IDE TODO SYSTEMS:** Do not create IDE-specific task files. Project progress belongs in `CYCLES.md`.
7. **COMPLETE THE WHOLE SLICE:** Build account boundary, publisher dashboard, states, tests, running browser walkthrough, documentation updates, and commit. Do not hand off only API scaffolding, tests, or documentation.
8. **PRESERVE F04:** Do not rewrite or weaken existing F04 service, publishing, validation, signing, authorization, immutable-storage, or public privacy contracts.
9. **NO PRODUCTION SHORTCUTS:** Do not ship fake authentication, fake Stripe behavior, fake KYC, fake transfers, fake ledger calculations, unsigned installation links, or placeholder buttons presented as production-complete behavior. Memory adapters are allowed only as explicit deterministic local boundaries.
10. **NO SECRETS:** Never commit credentials, provider keys, KYC, bank details, raw tokens, private reviewer data, package artifacts, generated output, or `.env` contents.
11. **SCOPE:** Do not implement F05-C through F05-M, native Swift client changes, or production external adapters in this phase. Document future boundaries rather than duplicating them.
12. **DOCUMENT FACTS, NOT TODOS:** Put implementation decisions and final route/state facts in the relevant DOCKS files. Put progress only in `CYCLES.md`. Do not add checkboxes, screenshots, logs, or completion evidence to DOCKS files.
13. **NO HUMAN-VERIFICATION CLAIM:** The final handoff must say every completed item is ready for human verification; it must not say the human verified it.

## When You Finish

Report in English only:

- F05-A and F05-B implemented files, grouped and listed separately.
- Final account, Developer Status, publisher, dashboard, earnings, statement, and withdrawal route contracts.
- Every state implemented and every state exercised.
- Focused test command and exact result.
- Full `bun test` command and exact result.
- Typecheck and lockfile-install results.
- Browser command used to start the service.
- Browser URL, viewport, route, interaction, and result for every item in the human review checklist.
- Security/privacy scan results.
- Documentation changes.
- Separate CYCLES entries marked complete.
- Commit hash.
- Explicit list of unverified external integrations and deferred F05 features.
- A separate human-verification handoff for every F05-A and F05-B item listed above.

Do not report screenshots, recordings, or an evidence package as a substitute for the written checklist. Visual evidence may be mentioned only as supporting evidence.

## Scope Decision Before Finish

- Completed: F05-A account and Developer Status, F05-B publisher dashboard and earnings surface, deterministic local boundaries for later payout/ledger/statement integrations, complete states, tests, running web walkthrough, documentation, and commit.
- Remaining: F05-C through F05-M, production Tosh account integration, Stripe Billing, Stripe Connect, engagement ledger, tax/fraud/compliance operations, native Marketplace client handoff, host installation, and live deployment.
- Next-scope estimate: create a new prompt only for the next substantial feature after F05-A and F05-B are human-reviewed. Do not create a testing-only or documentation-only prompt.
- Decision: F05-A and F05-B are separate implementation handoff items delivered in one sequential prompt; both must be complete before the session ends.
