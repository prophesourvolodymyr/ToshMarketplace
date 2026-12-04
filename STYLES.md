# STYLES.md — Tosh Marketplace Visual System

This is the required visual and interaction extension for the Tosh Marketplace public web catalog, publisher surfaces, and native Marketplace clients. It follows the shared Tosh system in `../STYLES.md`; it does not replace it. The web and native clients use different rendering technologies, but they must feel like one product.

## Authority and Reading Order

Use the documents in this order:

1. `../STYLES.md` — shared Tosh typography, semantic color, spacing, accessibility, motion, and writing foundations.
2. This file — Marketplace composition, component behavior, widget previews, category discovery, and web/native parity.
3. The relevant feature `DOCKS.md` — product, data, security, state, and route requirements for the surface being built.
4. The host app style document — host-shell material and platform constraints around the embedded native client.

When documents disagree, the shared Tosh system wins for foundations, this file wins for Marketplace presentation, and the feature `DOCKS.md` wins for product behavior, ownership, security, and privacy. A feature document must link this file when it owns a visible Marketplace surface. A host may adapt material to the platform, but it may not remove the shared hierarchy, vocabulary, state treatment, or accessibility behavior.

Do not create a second Marketplace palette, font stack, spacing scale, preview interaction, or category interaction in a child feature. If a rule is needed by both the web catalog and a native client, update this file first and then reference the rule from the affected `DOCKS.md` files.

## Product Expression

“Apple-like” means calm platform-native hierarchy, excellent typography, generous breathing room, direct manipulation, restrained material, and clear trust signals. It does not mean copying Apple trademarks, artwork, proprietary assets, or a page pixel-for-pixel.

Marketplace should feel:

- **Editorial:** one strong product story at a time; metadata supports the decision instead of competing with it.
- **Trusted:** compatibility, publisher, source, license, privacy, release, and safety context are visible before an install handoff.
- **Quietly premium:** polished spacing, materials, rounded geometry, and motion; no ad-network density, noisy badges, or decorative motion.
- **Host-aware:** the web catalog can show the ecosystem, while the native client makes the current host and its permissions explicit.
- **Predictable:** the same product identity, tab names, category names, action labels, and states appear in the same order on web and native.

The visual priority is:

```text
product identity → safe preview → compatibility/trust → primary action → supporting metadata
```

Private account data, package internals, signing values, runtime values, and raw user activity never become visual decoration.

## Shared Foundations

### Typography

Use the system face. The web stack is `-apple-system`, `BlinkMacSystemFont`, `system-ui`, `sans-serif`; native uses the platform SF Pro styles and Dynamic Type. Do not introduce a custom Marketplace font.

| Role | Web guidance | Native guidance | Use |
|---|---|---|---|
| Display | system display face, tight tracking, `clamp()` sizing | `.largeTitle` or system rounded display when it supports the hero | Product names and hero statements |
| Title | system title weight, near-zero tracking | `.title`, `.title2`, or `.headline` | Page and section titles |
| Body | system text, readable line length, `1.45–1.6` leading | `.body` / `.subheadline` | Explanations and descriptions |
| Label | medium or semibold, sentence case | `.callout` / `.caption` weight | Buttons, tabs, fields, statuses |
| Caption | never below the shared accessibility minimum | `.caption` / `.caption2` where readable | Publisher, version, timestamps |
| Code | `ui-monospace`, `monospace` | monospaced system design | Versions, IDs, diagnostics only |

Large text uses negative tracking only when the size needs it; body copy stays close to normal tracking. Use weight and spacing for hierarchy before adding color. Product name, publisher, host, release, and status are separate text roles, not one compressed line.

### Semantic Palette

The web catalog uses a light reading surface with a dark wayfinding rail by default. It must provide a dark appearance variant without changing hierarchy. Native clients use system materials and appearance-adaptive colors; the semantic roles remain the same.

| Token | Marketplace meaning | Light web value | Dark/native direction |
|---|---|---|---|
| `canvas` | Document background | `#f6f7f8` | Near-black graphite |
| `canvasDeep` | Outer/background depth | `#eceff0` | Smoked graphite |
| `rail` | Persistent wayfinding | `#111416` | Near-black smoked glass |
| `surface` | Product/card surface | `#ffffff` | Elevated graphite or material |
| `surfaceSecondary` | Grouped/supporting surface | `#f1f3f4` | Translucent charcoal |
| `surfaceRaised` | Hero, selected, or focused surface | `#ffffff` | Lighter material/graphite |
| `textPrimary` | Main readable content | `#111214` | Soft white |
| `textSecondary` | Supporting copy | `#5e6668` | Cool gray-white |
| `textTertiary` | Metadata and hints | `#7a8284` | Dim gray-white |
| `separator` | Group boundary | `rgba(17, 20, 22, .12)` | `rgba(255, 255, 255, .14)` |
| `separatorStrong` | Control edge | `rgba(17, 20, 22, .22)` | `rgba(255, 255, 255, .24)` |
| `accent` | Primary action and selected category | Warm coral, `#ff806f` | Contrast-checked coral |
| `accentBright` | Hover/active accent | `#ff9a89` | Lighter coral |
| `info` | Host selection and links | Sky blue, `#4d86d8` | `#86b5ff` |
| `success` | Compatible, healthy, paid, installed | Accessible green | Accessible green |
| `warning` | Pending, review, grace, attention | Accessible amber | Accessible amber |
| `danger` | Failed, revoked, destructive | Accessible red | Accessible red |
| `focusRing` | Keyboard focus | High-contrast blue/black edge | High-contrast white/accent edge |

Semantic colors are paired with text, icons, or shape. Accent and status colors do not become full-page gradients. Gradients are allowed only for editorial hero art, category artwork, and preview material where a contrast overlay keeps all text readable. A native `glassEffect` or material must have an opaque, high-contrast fallback for Reduce Transparency, Increased Contrast, older systems, and complex backgrounds.

### Geometry and Spacing

Use the shared four-point grid:

```text
4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 / 64
```

- Web workspace content uses an intrinsic max width around `1180px`; the desktop rail is a constrained `220–300px` region, never a hardcoded page position.
- Native Marketplace keeps the host Settings split and uses a flexible sidebar in the `220–300pt` range.
- Small controls use an `8–12px/pt` radius. Cards use `16–20`. Primary hero surfaces use `24–30`. Widget and category previews may use `26–30` when the larger radius supports their physical shape.
- Interactive controls have at least a 44px/pt touch-oriented target and a visible pointer/keyboard target. Padding grows with Dynamic Type.
- Shadows are broad and quiet. Borders and material edges provide primary separation; a shadow never carries meaning alone.
- Layout uses intrinsic grids, flex, adaptive columns, and safe areas. Never hardcode a product surface to one viewport, one window width, or one screenshot size.

## Marketplace Information Architecture

Both clients expose the same public navigation vocabulary:

```text
Discover · Work · Play · Create · Develop · Categories · Updates
```

The persistent rail/sidebar owns wayfinding, search, account state, and the signed-in library. The main workspace owns the current route and scroll. A product detail route always keeps a visible Back path to the originating tab and preserves the search/category/host context.

The product detail hierarchy is fixed:

```text
Back → hero identity/actions → public stats → detail tabs → selected content
```

The detail tabs are:

```text
Overview · Ratings & Reviews · What’s New · Privacy & Permissions
```

The native client may use SF Symbols, materials, and native controls; it must not replace this hierarchy with a separate app-specific catalog model.

## Web Catalog Rules

The public website is a same-origin, safe metadata catalog. It does not execute widget code, expose package files, or imply that a browser preview is a running widget.

- The desktop rail is fixed to the viewport while the document workspace scrolls. Only a bounded signed-in library list may scroll inside the rail.
- Narrow layouts use sticky top chrome, one document scroll surface, and no hidden second horizontal page.
- Discovery begins with a clear editorial lead, then a responsive product grid. The page should have one primary action per visible surface.
- Host filtering is a logo-only app switcher, not a dropdown. The all-host state and selected host tiles have visible selected/focus treatments and accessible names. Host names remain available to assistive technology even when omitted from visible tile copy.
- Product cards keep a stable vertical rhythm: product mark and identity, publisher, summary, rating, compatibility, truthful `View`/`Install` or preview-only actions, four equal safe preview slots, and a compact footer.
- Cards do not show bridge IDs, component IDs, artifact paths, signing values, package formats, ports, private settings, or runtime values.
- The detail hero is full-width within the workspace and may use a product-specific editorial gradient. The icon, category, title, publisher, public-metadata context, Share action, and current install/open/update state remain readable at every width.
- The stats band exposes labeled public facts: rating, category, developer, widget count, release, and compatible-host count. Meaning is never encoded by color alone.
- External links are limited to validated source, license, support, privacy, and host-download destinations.

## Native Marketplace Rules

The native Marketplace is a host-local client, not a second web browser and not a replacement for the host runtime.

- It remains inside the existing host Settings window and preserves the host rail, safe area, keyboard navigation, and Back behavior.
- The sidebar keeps Marketplace identity, search, the shared tabs, the local account footer, update count, and the bounded installed-app library.
- Use native materials (`glassEffect` where available, otherwise system material) with one material language per surface. Do not stack unrelated blur layers or reproduce private Apple shaders with decorative CSS-like layers.
- Native buttons, pickers, toggles, sliders, VoiceOver labels, Dynamic Type, Reduce Motion, Reduce Transparency, and Increased Contrast take precedence over web-specific implementation details.
- The product card, hero, stats, detail tabs, ratings, release notes, privacy copy, category accordion, and widget preview rows preserve the web order and vocabulary.
- Install, Open, Manage, Uninstall, Update, Share, checkout, entitlement, and withdrawal actions state their real owner. A local preview notice is never presented as a completed installation, payment, payout, or runtime launch.
- Public browsing remains available when account, entitlement, billing, or host state is unavailable. Gated actions explain the exact requirement without hiding safe metadata.

The host app's own `STYLES.md` owns the surrounding notch/window material. This extension owns the Marketplace workspace inside that shell.

## Component Contracts

### Product Cards

One card represents one product and one decision. The identity row contains the product mark, name, publisher, and a short public summary. The rating sits near the summary; compatibility appears as labeled text or a labeled status chip. Actions are ordered primary first, then quiet secondary actions. Screenshot slots are safe visual placeholders until an allowlisted public image exists.

The card never pretends that `Install` means a package was installed. Web and native preview fixtures use explicit preview-only copy. Installed state, update availability, and host compatibility use text plus status icon/shape.

### Product Detail

The hero carries the product identity and the action. The following stat band is quiet and factual. Tabs preserve route state and support keyboard/focus traversal. Overview leads with safe previews; ratings and release notes show public history; privacy explains the public boundary and host permission ownership.

Loading replaces the whole relevant region with stable skeleton geometry. Empty, unavailable, incompatible, revoked, quarantined, offline, and API-error states use a readable explanation and the next safe action. They never look like normal installable products.

### Tilted Widget Preview

Every product widget gets a named subsection and a row of public preview surfaces for its declared sizes. The preview is an illustration or allowlisted image, never executable widget code. On web, the supplied TiltedCard interaction is the reference implementation:

| Property | Marketplace value |
|---|---|
| Perspective | `800px` |
| Hover rotation | Pointer position maps to up to `14°` on X/Y |
| Hover scale | `1.10` |
| Hover spring | `damping: 30`, `stiffness: 100`, `mass: 2` |
| Caption | Follows the pointer, fades in on entry, rotates from vertical pointer velocity, hides on exit |
| Image | Absolute, cover-fit, `15px` radius, compositor-friendly transform |
| Overlay | Optional content at `translateZ(30px)`; never reveals private/runtime data |
| Touch | Flat, static preview; no fake hover or forced drag |
| Focus | Visible high-contrast focus; centered emphasis may be used without requiring a pointer |
| Reduced motion | No tilt, scale, caption movement, or continuous effect; preserve content and focus |

The web preview keeps the component's `showMobileWarning` behavior only when a static explanation is necessary; it must not block reading or navigation. Native clients use the platform equivalent: pointer hover may reach a conservative maximum of `10°` and `1.035` scale so the card remains stable in a resizable host window, while focus, VoiceOver, touch, and reduced-motion behavior remain equivalent. A native preview is never made dependent on pointer hover.

Each preview gallery is independently scrollable on wide layouts. Keyboard arrows move within the gallery, focus stays visible, and a narrow viewport never creates document-level horizontal overflow.

### Accordion Category Discovery

Discover and Categories share one five-panel sequence:

```text
All · Work · Play · Create · Develop
```

The web implementation follows the supplied AccordionGallery contract:

| Property | Default |
|---|---|
| Height | `460px` |
| Gap | `10px` |
| Radius | `16px` |
| Active expansion ratio | `0.52` |
| Perspective | `1400px` |
| Inactive tilt | `8°` |
| Parallax | `0.5` |
| Duration/ease | `0.6s`, `power3.out` |
| Label stagger | `0.06s` |
| Trigger | Hover, click, focus, and keyboard |
| Inactive treatment | Grayscale/dimmed artwork; selected panel returns to full color |

On desktop, panels form one horizontal row. The selected panel expands, inactive panels remain legible, and each category retains a visible or compact label plus an accessible name. Hover/focus can preview the next category; click, Enter, and Space commit the selection and update the product filter. Arrow keys move focus and selection in document order with wrapping.

On narrow web layouts, panels stack vertically, the selected panel grows in height, and the document never acquires page-level horizontal overflow. Native clients use the same five panels, expand the selected panel, support hover/click and Left/Right or Up/Down commands, and use a native spring around `response 0.55` with `bounce 0.08`. Category identity remains available in every state; selection is never color-only.

Reduced motion removes tilt, parallax, stagger, scale, and continuous panel movement. It retains the selected category, focus ring, labels, filter result, and direct state replacement.

### Account, Entitlement, and Publisher Surfaces

F05 surfaces use the same Marketplace shell and tokens. Tosh+ and Tosh++ entitlement differences are shown as labeled access states, not mysterious locked cards. Publisher earnings, balances, pending/available/held funds, withdrawal, tax, fraud, and provider states use the same semantic status language and never expose payment, KYC, bank, or private usage data in public catalog surfaces.

Hosted billing and Connect onboarding are ordinary external flows with explicit return context. Do not simulate provider verification or money movement inside a decorative Marketplace modal.

## State and Feedback Rules

| State | Visual treatment | Required user understanding |
|---|---|---|
| Loading | Stable skeletons with calm opacity/progress | Which public surface is loading |
| Ready | Full hierarchy and one clear primary action | What the product is and what can happen next |
| Empty/no matches | Quiet empty surface with reset/search action | Why nothing is shown and how to recover |
| Offline/API error | Safe message, retry, preserved route/filter state | Whether data is current and what retry does |
| Unavailable/not found | Neutral error surface with Back/catalog action | The product cannot be shown, not that it is installable |
| Incompatible host | Warning text, host context, no install handoff | Which host is incompatible and what alternatives exist |
| Quarantined/revoked | Danger/warning label and blocked action | Trust status and safe next step |
| Signed out | Public browsing plus account entry | Which content is public and what requires sign-in |
| Signed in | Account/library state with bounded private rows | Which local data is being shown |
| Entitlement pending/expired | Labeled access state and hosted renewal path | Why a gated action is unavailable |
| Preview action | Inline status notice | No install, launch, payment, payout, or removal occurred |
| Reduced motion/transparency | Same content with static/opaque treatment | Preferences change motion/material, not meaning |

Feedback appears at the point of action, is announced through the platform accessibility channel, and does not rely on a long-lived toast or a color flash.

## Motion and Material

Motion follows the shared Apple interaction principles: respond immediately, animate from the current presentation value, preserve spatial continuity, and allow a new action to interrupt an existing transition.

| Interaction | Default | Reduced-motion fallback |
|---|---|---|
| Button press | Immediate pressed state; native spring around `response 0.24`, `damping 0.82` | Direct opacity/border change |
| Tab/category selection | Short color/opacity change; accordion uses its documented spring | Immediate selection replacement |
| Hero/detail reveal | Fade plus bounded scale from the route source | Fade only |
| Preview tilt | Pointer-tracked transform with the TiltedCard spring | Flat preview |
| Loading | Calm nonessential opacity/progress motion | Static progress indicator |
| Success/error | Small emphasis at the changed control | Icon/text/status replacement |

Do not use looping background motion, bounce without input momentum, shake loops, delayed essential content, or transitions that lock the user out. `prefers-reduced-motion`, accessibility Reduce Motion, Reduce Transparency, and Increased Contrast are first-class states, not post-processing.

## Accessibility and Content

- Every tab, category, product action, host tile, widget size, and preview-only action has a meaningful accessible name.
- Mouse, trackpad, touch, keyboard, and VoiceOver/assistive technology can reach the same outcome. Hover is an enhancement, never the only route.
- Focus is visible, logical, and preserved through route, filter, loading, and selection changes. Escape dismisses transient web UI and native controls use the platform dismissal convention.
- Dynamic Type and browser zoom may wrap titles and labels; they must not hide actions or create an inaccessible nested scroll.
- Public copy uses `product`, `publisher`, `host`, `component`, `widget`, `release`, `permission`, `quarantine`, `revocation`, `rollback`, and `preview` consistently.
- Say what happened and what the user can do next: “Install preview only — no package was installed” is acceptable; “Something went wrong” alone is not.
- Preview images and category artwork have safe alt/accessibility labels. Untrusted paths, package content, credentials, runtime data, and raw provider errors never reach visible copy.

## Documentation Contract

The visual rule is complete only when the feature documentation points back here and names its intentional platform adaptation. The current Marketplace documentation must follow this contract:

- F04-C web catalog: `features/F04-marketplace/F04-C-web-marketplace/DOCKS.md`
- F04-D native client reference: `../NotchinTosh/features/F4-MArketplace/F04-D-swift-marketplace/DOCKS.md`
- F05-E native economy handoff: `features/F05-marketplace-economy/F05-E-swift-marketplace-client-and-host-handoff/DOCKS.md`
- F05 web economy surfaces: the F05 root and child `DOCKS.md` files

Feature documents describe what a surface owns and every product state. This file describes how that surface looks, moves, speaks, and remains accessible. A visual deviation is valid only when the owning feature document explains the host/platform reason and keeps the shared hierarchy intact.

## Liquid web client (2026-12-03)

- The web catalog keeps its white canvas and card layout. `src/web/liquid.css` is the final layer, loaded after `catalog.css` and after the website's `tosh.css` and `menubar.css`, which `server.ts` serves from the read-only `/site/` mount.
- One menu bar: the website's capsule (`mountMenuBar`) sits in `<body>` outside `#app`, so route re-renders never destroy it. Content clears it with `--marketplace-nav-clearance`; narrow layouts keep the capsule's mobile sheet.
- Rail: a floating liquid-glass panel inset 10 px (radius 24) with the website's refraction where the browser supports it (`data-glass="refract"`) and a frosted fallback elsewhere, a smoked dark tint, a bright specular rim, and a lighter selected-row capsule. Reduced transparency and increased contrast switch it to opaque graphite.
- Banner: the real Tosh logo (`/site/shared/brand/tosh-logo-96.png`, 36 px), "Tosh" over "Marketplace", and a plain background-free collapse icon; 56 px tall with a hairline below.
- Row icons are tiles built with CSS and inline SVG: 28 px black-glass rounded squares with an accent family (Discover blue, Work violet, Play rose, Create amber, Develop teal, Categories graphite, Updates green).
- The rail collapses and resizes: default 240 px, clamp 200–380 px, snap-collapse under 150 px, Alt+S, session persistence, and a separator handle (`role="separator"`, arrow keys ±16 px, Home/End, double-click resets). This replaces the earlier 220–300 px web guidance; narrow layouts keep the sticky header and sheet without a handle.
- Primary actions use the website's black liquid `.btn`; secondary actions, chips, search fields, and the host switcher are light glass; detail tabs use the website's liquid segmented control. Press physics comes from `data-liquid`.
- Test accounts (local preview, no real sign-in): Ava Test (Tosh Free), Max Test (Tosh+), Nova Test (Tosh++, Developer), and signed out, chosen from the rail footer card. They drive the plan and Developer chips, the per-account library, the Updates count, and the entitlement copy on install previews. The choice lives in `sessionStorage` for the tab session.
