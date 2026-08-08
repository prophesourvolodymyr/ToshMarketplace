# F05-E — Swift Marketplace Client and Host Handoff

F05-E defines how native Tosh hosts consume the marketplace account, entitlement, product, and withdrawal contracts without importing the web service implementation or taking ownership of publisher payments. The native client is a host integration boundary; the service remains authoritative for public catalog, account, billing, earnings, and withdrawal state.

## What We Build

- Versioned native models for account, Developer Status, subscription entitlement, ordinary/premium catalog tabs, product compatibility, and safe withdrawal status.
- Same-window Marketplace workspace navigation that preserves host-owned settings and library context.
- Web checkout handoff for Tosh+ and Tosh++ rather than native secret-key payment processing.
- Account settings path for enabling Developer Status.
- Native rendering of ordinary marketplace products and a distinct premium `++` tab.
- Entitlement-aware install/update handoff that delegates package verification and permission prompts to the host.
- Publisher Earnings link that opens the authenticated web dashboard or hosted onboarding flow externally.
- Offline, stale, signed-out, subscription-pending, and account-restricted states.

## Ownership

The Swift client owns presentation, navigation, host compatibility context, local installed-library state, and handoff requests. It does not own:

- Stripe secrets, customer payment methods, or KYC documents;
- plan pricing or pool rates;
- subscription truth beyond a time-bounded server projection;
- revenue allocation or usage scoring;
- package trust, signature verification, permissions, runtime execution, or local removal;
- publisher account ownership or transfer history.

A native client may cache safe projections for a bounded period. It must not treat a stale entitlement as proof of indefinite access or treat an artifact URL as verified installation permission.

## Visual Style Contract

The native economy client follows [`../../../STYLES.md`](../../../STYLES.md) for Marketplace hierarchy, system typography, semantic status language, product/detail surfaces, category accordion, widget preview behavior, focus, and reduced-motion parity. Host materials may remain platform-native; account, entitlement, premium-tab, checkout, earnings, and withdrawal states must keep the same readable hierarchy and must not expose private financial data in public catalog surfaces.


## Native Workspace

The Marketplace workspace retains the existing host rail and Settings navigation. It presents:

- account state and sign-in action;
- ordinary catalog tab;
- premium `++` tab with lock/upgrade state when the user lacks Tosh++;
- Discover, Work, Play, Create, Develop, Categories, and Updates surfaces as public/catalog views;
- installed app library and host-owned Manage/Uninstall actions;
- account settings and Developer Status toggle;
- web checkout and billing-management actions;
- Publisher Earnings link for accounts with a publisher record.

The native client never renders a publisher’s private balance inside a public catalog card. Earnings are shown only in the authenticated publisher surface and use safe projections.

## Handoff Contracts

### Checkout

The service returns a hosted checkout URL or account-billing URL. The native client opens it in the supported external browser, preserves an explicit return context, and refreshes the entitlement projection after return. A browser return without a verified webhook cannot activate a plan.

### Product installation

The client requests a host-scoped product detail projection. The service reports public compatibility and entitlement eligibility. The host then performs its own signed package verification, capability consent, installation, lifecycle, and rollback. A premium product without Tosh++ entitlement has no installation handoff, but its public metadata may remain discoverable.

### Developer Status

The client opens the account settings surface and submits a versioned status request through the authenticated service boundary. It shows pending or restricted state from the server and never assumes that a local toggle succeeded.

### Earnings and withdrawal

The native client opens the web publisher dashboard. A withdrawal request and hosted Connect onboarding remain web/provider flows. No identity document is downloaded into the native app, and no bank data is mirrored into host settings.

## States

| State | Native behavior |
|---|---|
| Signed out | Public catalog and safe product metadata remain available; account actions request sign-in. |
| Signed in | Account, library, entitlements, and Developer Status projection are available. |
| Entitlement loading | Keep the selected route and show a stable loading state; do not show an install action until eligibility is known. |
| Tosh+ active | Ordinary products can continue through host compatibility and verification. |
| Tosh++ active | Ordinary and premium products can continue through host compatibility and verification; premium tab is unlocked. |
| Checkout pending | Show hosted checkout action state and preserve selected plan; no access grant is inferred. |
| Payment failed/grace | Show safe renewal action and documented access state; installed components remain host-owned. |
| Expired/refunded | Hide new entitlement-gated handoffs; do not silently remove an installed component without the host’s explicit policy. |
| Developer Status off | Show local-development and enable-status actions; publisher private routes remain unavailable. |
| Developer Status enabled | Show publisher/dashboard link and submission context. |
| Account restricted | Explain that an account or publisher action is restricted; preserve public browsing. |
| Offline | Show cached safe metadata with freshness state; disable checkout, status changes, install handoff, and withdrawal actions. |
| Host incompatible | Explain incompatibility and show safe alternative host context; never infer compatibility from package presence. |
| Reduced motion | Remove transforms and continuous effects while preserving tab, focus, and route state. |

## Security and Privacy

- Native logs contain route/status categories and request IDs, never payment, KYC, bank, account tokens, or runtime data.
- Hosted URLs are short-lived, scoped, and never persisted as public product metadata.
- The client discards private service fields before rendering public cards and detail pages.
- Entitlement checks are server-authoritative and host-scoped.
- A stale cached entitlement cannot be used to create an installation handoff without a fresh server decision.

## Files

- `../NotchinTosh/Sources/NotchinTosh/MarketplaceViews.swift` — preserved native Marketplace behavioral reference and future consumer.
- `../NotchinTosh/Sources/NotchinTosh/MarketplaceParityViews.swift` — native presentation surface adapted to the service contract.
- `src/domain.ts` — versioned service projections consumed by native clients.
- `src/http.ts` — public/authenticated catalog, account, entitlement, and handoff routes.
- `ToshSDK` — client contract and host compatibility models when versioned.

## Dependencies

- `F04-C` — public catalog/detail and safe web projections.
- `F04-D/F04-E` — preserved native client and host runtime boundaries.
- `../../../STYLES.md` — shared Marketplace web/native visual hierarchy, widget/category interactions, accessibility, motion, and status language.
- `F05-A` — account and Developer Status.
- `F05-F` — host installation and entitlement handoff.
- `F05-I` — billing and entitlement state.
- `F05-J/F05-M` — web withdrawal and publisher dashboard links.
