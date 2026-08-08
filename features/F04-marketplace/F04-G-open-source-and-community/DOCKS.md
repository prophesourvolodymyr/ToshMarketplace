# F04-G — Tosh Marketplace Open Source and Community

F04-G owns source visibility, license metadata, attribution, ratings, limited reviews, and user-facing community trust signals for marketplace products. It keeps source inspection separate from runtime package execution and keeps ordinary community feedback separate from urgent safety moderation in F04-F.

## What We Build

- Open-source listing metadata with repository URL, license, source revision, attribution, contribution instructions, and reproducibility notes where supplied.
- Product and release detail signals that identify source and license context without exposing private user data.
- Local fork and derivative identity rules that preserve attribution and prevent publisher namespace or signature reuse.
- Controlled ratings and limited reviews subject to account, abuse, privacy, and moderation policy.
- Publisher responses without publisher mutation of user-authored reviews.
- Product/release context for ratings so corrected releases can be distinguished from broken historical releases.
- Public community projections that never expose device identity, runtime data, credentials, or private widget settings.

## Ownership and Boundary

`ToshMarketplace/` owns public source/license/attribution metadata, community data contracts, moderation-facing review state, and product-detail projections. Publishers own the accuracy of their declared source and license metadata. Hosts own package verification, runtime execution, permissions, local settings, and local user data.

Ratings and reviews do not replace safety reports. Malware, capability misuse, privacy harm, or security concerns use F04-F's urgent moderation path rather than an ordinary one-star review.

## Open-Source Listings

A publisher may mark a product or host component as open source. The public representation may contain:

- Repository URL.
- SPDX-compatible license identifier where possible.
- License URL or repository license file.
- Source revision or release tag corresponding to the published binary.
- Publisher attribution and contribution instructions.
- Build or reproducibility notes when supplied.

Source code is not required inside the runtime package. A repository link is the normal inspection and contribution path.

## Source and Runtime Separation

A source repository may contain bridge source, shared product logic, tests, schemas, developer instructions, and documentation. An installed package contains only the signed host component, manifest, runtime assets, digest, and signature metadata required by the host contract.

Hosts never execute repository files, agent instructions, or source files from a product page. A source URL is informational and must pass the same external-link allowlist as other public metadata.

## Forks and Modifications

Users may modify or fork open-source widgets under the declared license. A local modification:

- Is not silently treated as the original publisher's release.
- Uses a distinct local or forked identity.
- Preserves required attribution and license notices.
- Passes local host validation before running.
- May be submitted as a new product or publisher release only through the normal publishing flow.

A fork must not reuse another publisher's namespace, signature, branding, or release identity without permission.

## Ratings and Reviews

V1 community features remain deliberately limited:

- Eligible users may submit a controlled rating for an installed or previously installed product.
- Eligible users may write a limited review.
- Reviews can be reported, moderated, hidden, or removed.
- Ratings retain product and release context so an old broken release does not permanently obscure a corrected version.
- Publishers may respond through the dashboard without editing user reviews.
- Comments, follows, feeds, and broad social networking are outside this feature's public contract.

The service must define account eligibility, abuse limits, duplicate-rating behavior, edit/removal rules, and privacy-safe retention before exposing community actions.

## Product Detail Community Signals

Product pages may show:

- Aggregate rating and count.
- Verified installation or usage indicator when privacy-safe.
- Short review excerpts after moderation.
- Publisher response status.
- Last updated date.
- Review and safety status without exposing private moderation evidence.

No community signal may expose exact device information, account identifiers, private settings, runtime user data, or sensitive host capability grants.

## Attribution and License Safety

Open-source and derivative products display required attribution. The marketplace preserves publisher-supplied attribution and license information in public pages and package records. Originality review considers source links, visible branding, declared dependencies, and publisher explanations.

A product cannot present a copied project as original. License and attribution requirements remain applicable to local forks and republished releases.

## States and Failure Behavior

| State | Behavior |
|---|---|
| No source metadata | Product remains viewable with a clear absence of source information; the browser does not invent a repository or license. |
| Source available | Repository, revision, license, and attribution links are rendered only after URL and metadata validation. |
| Review available | Moderated excerpts and aggregate signals are shown with product/release context. |
| Review reported | The ordinary review is hidden or marked according to moderation policy while the safety/report route retains the case. |
| Review removed | Product remains available without the removed text; removal does not erase audit requirements. |
| Forked product | Distinct identity, attribution, and source relationship are visible; original publisher ownership is not implied. |
| Privacy-limited signal | Device or usage indicator is omitted when it cannot be made privacy-safe. |
| Service unavailable | Public product metadata remains readable where available; community actions fail safely without duplicate submissions. |

## Files

- `src/domain.ts` — public source, license, attribution, rating, review, and moderation-facing value types when added to the domain.
- `src/catalog.ts` — safe public projection of source/license/community summaries.
- `src/publishing.ts` — publisher responses, report ownership, and moderation transitions shared with F04-F.
- `src/http.ts` — public detail, authenticated publisher, rating, review, report, and response contracts.
- `src/storage.ts` — immutable release-linked community records, moderation state, and retention boundaries.
- `src/marketplace.test.ts` — source/license projection, fork identity, rating/review, moderation, and privacy contracts.

## Dependencies

- `F04-A` — product, publisher, host component, release, public projection, and privacy boundaries.
- `F04-B` — authenticated publisher and release lifecycle.
- `F04-F` — safety reports, moderation, quarantine, takedown, and appeals.
- `../../../ToshSDK` and host apps — package identity and installation context only; community data never grants runtime access.
- `../../../STYLES.md` — readable public metadata, accessibility, status, and safe-link language.
- `../../../../NotchinTosh/features/F4-MArketplace/F04-G-open-source-and-community/DOCKS.md` — preserved behavioral reference only; implementation ownership is adapted to this repository.
