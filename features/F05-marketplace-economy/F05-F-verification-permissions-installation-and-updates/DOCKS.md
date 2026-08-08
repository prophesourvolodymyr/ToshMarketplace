# F05-F — Verification, Permissions, Installation, and Updates

F05-F defines the host-side boundary for products whose catalog access is controlled by Tosh+ or Tosh++. It connects marketplace entitlement and compatibility projections to the existing host verification and installation contract without allowing the marketplace or subscription service to execute package code.

## What We Build

- An explicit server decision for product visibility, plan eligibility, host compatibility, and handoff availability.
- Host-side verification of package identity, digest, signature, manifest, SDK/platform range, capability declarations, and release state.
- Entitlement-aware installation and update handoff for ordinary and premium products.
- Stable behavior when billing is pending, in grace, expired, refunded, disputed, or unavailable.
- Capability consent and permission explanations owned by the host.
- Atomic update, prior-release rollback, quarantine, revocation, disable, and removal behavior.
- Offline and stale-entitlement safeguards that do not silently grant premium access or destroy installed state.

## Predicate Separation

An installation action is available only when all relevant predicates succeed:

```text
public release
  ∧ compatible host
  ∧ active/trusted release
  ∧ plan entitlement
  ∧ host capability policy
  ∧ package verification
  ∧ user permission/consent
```

The marketplace must not collapse these into a single “available” boolean in a way that hides the cause. The host must not infer entitlement from a product’s public visibility or from an artifact URL.

## Product Tiers

- Ordinary products are included in Tosh+ and Tosh++ according to the active plan contract.
- Premium `++` products are visible through a distinct tab and require Tosh++ entitlement for installation/update handoff.
- A public product can be browsed without an entitlement; gated actions explain which plan is required.
- A user who changes plan sees the new server-authoritative entitlement after billing webhook synchronization, not immediately from a checkout return.

## Installation and Update Flow

1. The client requests product detail with the selected host ID and current account context.
2. The service returns safe public metadata, compatibility context, and entitlement eligibility.
3. The host requests or receives a signed handoff reference only when entitlement and public release predicates pass.
4. The host downloads the package through its own trusted path.
5. The host validates package structure, digest, signature, publisher identity, release state, SDK/platform range, capabilities, and permissions.
6. The host presents user-facing permission explanations and requests consent.
7. The host installs atomically and records the verified release locally.
8. Updates repeat the validation path and keep the prior verified release until the new one is healthy.
9. Quarantine/revocation signals can disable new install/update or stop an affected component according to severity.

## Billing State Behavior

| Billing state | New install | Update | Existing installed component |
|---|---|---|---|
| Active paid period | Allowed if all other predicates pass | Allowed if all other predicates pass | Host runs normally |
| Checkout pending | Blocked until server entitlement is active | Existing host state unchanged | Host runs according to local policy |
| Payment failure/grace | No new gated handoff unless policy explicitly allows it | No gated update unless policy explicitly allows it | No silent removal; show renewal state where host supports it |
| Canceled at period end | Allowed until paid period ends | Allowed until paid period ends | Host runs normally until entitlement policy changes |
| Expired/refunded | Blocked for gated products | Blocked for gated products | Host retains package; runtime action follows the versioned entitlement policy and never silently deletes local data |
| Premium product with Tosh+ only | Blocked | Blocked | An already installed component follows the existing-install policy |
| Account restricted | Blocked for affected actions | Blocked for affected actions | Safety and host-local controls remain available |
| Marketplace unavailable | No fresh handoff | No fresh gated update | Last verified release remains host-owned and available subject to local safety state |
| Release quarantined/revoked | Blocked | Blocked | Host consumes the safety signal and warns, disables, or rolls back according to severity |

The exact behavior for an installed app after entitlement expiry must be versioned per host contract. The default is to avoid silent uninstallation and to preserve user data; network-dependent or subscription-dependent runtime features may explicitly refuse service after the grace policy ends.

## Permission Boundary

Subscription access never grants a capability. A product’s declared capabilities and permission explanations are reviewed by F04 and consented to by the host user. A premium product follows the same permission path as an ordinary product. The host can reject a handoff even when billing and release state are valid.

## Offline and Stale State

- The host may continue a previously verified local release when the marketplace is temporarily offline if its local safety and entitlement cache policy permits it.
- A stale cache cannot create a first-time premium installation handoff.
- Cache records include freshness and host/product/plan scope; a cache for Tosh+ cannot unlock a `++` product.
- Offline UI says whether the product is installed, cached, unavailable to install, or awaiting a fresh entitlement check.
- A provider timeout never becomes an entitlement revocation without a confirmed service state.

## Rollback and Quarantine

A failed update leaves the prior verified release active. A quarantine or revocation signal is host-consumable safety input, not a billing event. The host can disable only the affected widget/component or the whole package based on severity and retains audit context. Marketplace entitlement cannot override a host safety decision.

## Files

- `../NotchinTosh/features/F4-MArketplace/F04-E-host-runtime-and-installation/DOCKS.md` — preserved host runtime reference.
- `src/catalog.ts` — safe compatibility and entitlement projection boundary.
- `src/http.ts` — versioned handoff and product detail routes.
- `ToshSDK` and each host project — package, capability, permission, installation, and lifecycle contracts.
- Host-specific Marketplace client files — entitlement-aware presentation and handoff requests.

## Dependencies

- `F04-A/F04-B/F04-F` — release, trust, validation, quarantine, and compatibility contracts.
- `F05-I` — subscription and entitlement truth.
- `F05-E` — native client handoff.
- ToshSDK and supported hosts — verification, permissions, lifecycle, and local state.
