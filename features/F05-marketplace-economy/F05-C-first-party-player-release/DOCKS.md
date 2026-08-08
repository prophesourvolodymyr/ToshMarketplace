# F05-C — First-Party Player Release

F05-C defines the free first-party Tosh host baseline used to develop and exercise marketplace widgets. The Music Player is the default first-party host experience, but the product contract is host-neutral: Developer Mode may target any supported Tosh host app. This slice does not make the first-party host a special bypass around package, capability, trust, entitlement, or host-runtime boundaries.

## What We Build

- A free base Tosh experience with the first-party Music Player host available without Tosh+ or Tosh++.
- Stable first-party host and widget identifiers that can be used by local Developer Mode and published host components.
- Host SDK and package compatibility metadata for the player and any other released Tosh hosts.
- Safe first-party preview metadata for public catalog/detail surfaces where the player is intentionally listed.
- A clear distinction between built-in host functionality, local development targets, and marketplace-installed products.
- A release path that can produce first-party updates without mutating prior release history or weakening verification.

## Product Boundary

The default Music Player is a host supplied by Tosh. It is not a requirement that every widget be a music widget, and it is not the only valid development target. A widget can declare another supported host app as its target when that host has an adopted package, capability, permission, and runtime contract.

The free host includes local Developer Mode. Local unsigned packages are allowed only under the host’s explicit Developer Mode policy and remain local. A local package does not become a public product, an earnings-eligible release, or an entitlement-bearing app until it passes the F04 publishing path.

First-party and third-party products use the same public identity, compatibility, trust, and host-installation vocabulary. First-party ownership may be disclosed, but it must not silently bypass public release history, capability declarations, or safety response. A first-party product participates in a plan pool only when it is explicitly published as an eligible product under the same allocation policy; being the default host alone creates no developer allocation.

## States

| State | Host behavior | Marketplace behavior |
|---|---|---|
| Built-in available | Music Player launches with its host contract and local settings | Free first-party metadata may be shown without subscription gating |
| Host contract preview | Target is visible only to developers or test fixtures | No public installation promise; compatibility is labeled preview |
| Developer Mode off | Unsigned local packages are rejected or remain unavailable | Public products continue through the normal catalog |
| Developer Mode on | Valid local package may run under host policy | Local package remains invisible to public catalog and earnings |
| First-party release validating | Prior trusted host release remains active | Candidate is not public or installable |
| First-party release published | Host can receive the verified release | Public metadata follows the same projection and entitlement rules |
| Host deprecated | Existing installation follows host migration/removal policy | New compatibility and install actions are blocked or explain replacement |
| Host retired | Host stops accepting new components according to policy | Public product details show unavailable host context; history remains |
| Player unavailable | Host shows safe unavailable/error state without exposing package internals | Catalog does not infer universal compatibility |

## Host and Widget Contracts

Every supported host has:

- stable host ID and display metadata;
- package format and SDK version range;
- supported platform and host-version range;
- capability and permission catalog;
- widget size/state declarations;
- installation, update, rollback, and removal behavior;
- an entitlement handoff boundary if a product requires Tosh+ or Tosh++;
- local Developer Mode behavior.

A first-party player widget may be used as a reference implementation, but its private runtime data, media credentials, provider tokens, and local settings never enter the marketplace product model or public catalog.

## Free Development Flow

1. A developer runs the free base Tosh host.
2. Developer Mode selects any released host target, including the Music Player.
3. The SDK builds a local package and reports manifest, compatibility, capability, and runtime diagnostics locally.
4. The host verifies the local package under Developer Mode and launches it only with declared local permissions.
5. The developer may submit a signed package to the marketplace after enabling Developer Status.
6. Public release validation and review determine catalog visibility; local development remains independent.

## First-Party Release Flow

A first-party release uses the same immutable release sequence as third-party packages:

```text
source/build → manifest → compatibility → digest/signature
             → automated gates → reviewer/policy path
             → published release → host verification → update/rollback
```

A first-party emergency security response can quarantine or revoke a release, and the host retains its prior verified release when safe. No first-party code path may assume that an installed product is safe merely because it is owned by Tosh.

## Files

- `../NotchinTosh/` host implementation and native first-party player references remain outside this service.
- `ToshSDK/` host/package/manifest contracts when versioned and adopted.
- `src/domain.ts` host, component, widget, and release public projections.
- `src/catalog.ts` first-party product projection and host compatibility.
- `src/publishing.ts` release lifecycle and trust records.
- `src/validation.ts` package and signature checks.

## Dependencies

- `F04-A/F04-B/F04-F` — host, release, validation, trust, quarantine, and signature contracts.
- `F05-A` — Developer Status and account-to-publisher ownership.
- `F05-F` — host-owned verification and installation.
- ToshSDK and supported host projects — adopted package and runtime contracts.
