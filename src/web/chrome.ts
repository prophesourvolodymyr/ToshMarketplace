import { RAIL_WIDTH_MAX, RAIL_WIDTH_MIN, type RailLayout } from "./rail-layout";
import { SIGNED_OUT_PLAN_LABEL, TEST_ACCOUNTS, TEST_ACCOUNT_NOTE, type TestAccount } from "./test-accounts";
import type { MarketplaceTab } from "./marketplace-presentation";

export function escapeHTML(value: string | number | boolean): string {
  return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
}

export type TileFamily = "blue" | "violet" | "teal" | "amber" | "rose" | "graphite" | "green";
export type TileGlyph = MarketplaceTab | "person" | "chevron" | "sidebar";

export const RAIL_LOGO_SRC = "/site/shared/brand/tosh-logo-96.png";

const GLYPHS: Readonly<Record<TileGlyph, string>> = {
  discover: `<path fill-rule="evenodd" clip-rule="evenodd" d="M12 2.6a9.4 9.4 0 1 0 0 18.8 9.4 9.4 0 0 0 0-18.8Zm4.1 5.3-2.2 6-6 2.2 2.2-6 6-2.2Z"/>`,
  work: `<path fill-rule="evenodd" clip-rule="evenodd" d="M9 6.2V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.2h3.4A2.6 2.6 0 0 1 21 8.8v8.6a2.6 2.6 0 0 1-2.6 2.6H5.6A2.6 2.6 0 0 1 3 17.4V8.8a2.6 2.6 0 0 1 2.6-2.6H9Zm1.8 0h2.4V5h-2.4v1.2Z"/><path d="M3 12.4h18" fill="none" stroke="rgb(0 0 0 / 0.45)" stroke-width="1.5"/>`,
  play: `<path d="M8.4 5.2a1 1 0 0 0-1.5.86v11.88a1 1 0 0 0 1.5.86l9.7-5.94a1 1 0 0 0 0-1.72L8.4 5.2Z"/>`,
  create: `<path d="M16.2 3.9a2.6 2.6 0 0 1 3.7 3.7L9.2 18.3 4 20l1.7-5.2L16.2 3.9Z"/>`,
  develop: `<path d="M8.6 7.4 4 12l4.6 4.6M15.4 7.4 20 12l-4.6 4.6M13.3 5.4l-2.6 13.2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
  categories: `<rect x="3.6" y="3.6" width="7.2" height="7.2" rx="2.2"/><rect x="13.2" y="3.6" width="7.2" height="7.2" rx="2.2"/><rect x="3.6" y="13.2" width="7.2" height="7.2" rx="2.2"/><rect x="13.2" y="13.2" width="7.2" height="7.2" rx="2.2"/>`,
  updates: `<path fill-rule="evenodd" clip-rule="evenodd" d="M12 2.6a9.4 9.4 0 1 0 0 18.8 9.4 9.4 0 0 0 0-18.8Zm0 4.4a.9.9 0 0 1 .9.9v5.2l1.6-1.6a.9.9 0 1 1 1.3 1.3l-3.1 3.1a.9.9 0 0 1-1.3 0L8.3 12.8a.9.9 0 1 1 1.3-1.3l1.5 1.6V7.9A.9.9 0 0 1 12 7Z"/>`,
  person: `<circle cx="12" cy="8.2" r="4"/><path d="M4.4 20.2a7.6 7.6 0 0 1 15.2 0 .8.8 0 0 1-.8.8H5.2a.8.8 0 0 1-.8-.8Z"/>`,
  chevron: `<path d="m8 9.5 4-4 4 4M8 14.5l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  sidebar: `<rect x="3.5" y="5" width="17" height="14" rx="3.6" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M9.5 5.4v13.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>`,
};

export const TAB_TILE_FAMILY: Readonly<Record<MarketplaceTab, TileFamily>> = {
  discover: "blue",
  work: "violet",
  play: "rose",
  create: "amber",
  develop: "teal",
  categories: "graphite",
  updates: "green",
};

export function renderGlyph(glyph: TileGlyph): string {
  return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">${GLYPHS[glyph]}</svg>`;
}

export function renderTile(content: TileGlyph | { text: string }, family: TileFamily, modifier = ""): string {
  const inner = typeof content === "string" ? renderGlyph(content) : `<b>${escapeHTML(content.text)}</b>`;
  return `<span class="rail-tile${modifier ? ` ${modifier}` : ""}" data-family="${family}" aria-hidden="true">${inner}</span>`;
}

export interface RailLinkOptions {
  label: string;
  href: string;
  glyph: TileGlyph;
  family: TileFamily;
  selected: boolean;
  attributes?: string;
  badge?: { text: string; label: string };
}

export function renderRailLink(link: RailLinkOptions): string {
  const badge = link.badge ? `<span class="rail-badge" aria-label="${escapeHTML(link.badge.label)}">${escapeHTML(link.badge.text)}</span>` : "";
  return `<li><a class="rail-link${link.selected ? " rail-link--selected" : ""}" href="${escapeHTML(link.href)}"${link.attributes ? ` ${link.attributes}` : ""}${link.selected ? ' aria-current="page"' : ""} data-liquid="bar">${renderTile(link.glyph, link.family)}<span class="rail-link__label">${escapeHTML(link.label)}</span>${badge}</a></li>`;
}

function planTier(account: TestAccount): "premium" | "plus" | "free" {
  return account.planRank === 2 ? "premium" : account.planRank === 1 ? "plus" : "free";
}

export function renderPlanChips(account: TestAccount | undefined): string {
  if (!account) return `<span class="plan-chip plan-chip--public">${escapeHTML(SIGNED_OUT_PLAN_LABEL)}</span>`;
  const developer = account.developer ? `<span class="plan-chip plan-chip--developer">Developer</span>` : "";
  return `<span class="plan-chip plan-chip--${planTier(account)}">${escapeHTML(account.plan)}</span>${developer}`;
}

export function renderPlanLine(account: TestAccount): string {
  const developer = account.developer ? `<span aria-hidden="true"> · </span><span class="plan-text plan-text--developer">Developer</span>` : "";
  return `<span class="plan-text plan-text--${planTier(account)}">${escapeHTML(account.plan)}</span>${developer}`;
}

export function renderAccountCard(account: TestAccount | undefined): string {
  if (!account) {
    return `<div class="rail-account rail-account--signed-out"><div class="rail-account__summary">${renderTile("person", "graphite", "rail-tile--avatar")}<span class="rail-account__copy"><strong>Signed out</strong><span class="rail-account__chips">${renderPlanChips(undefined)}</span></span></div><p>Sign in to see your app library and updates.</p><button class="btn btn--small rail-account__signin" type="button" data-action="open-account-chooser" data-liquid="button" aria-haspopup="dialog">Sign in</button></div>`;
  }
  const developer = account.developer ? `, Developer, ${account.developer.publisherName}` : "";
  return `<div class="rail-account rail-account--signed-in"><button class="rail-account__card" type="button" data-plan="${planTier(account)}" data-action="open-account-chooser" data-liquid="bar" aria-haspopup="dialog" aria-label="${escapeHTML(`${account.displayName}, ${account.plan}${developer}. Switch test account`)}">${renderTile({ text: account.initials }, "graphite", "rail-tile--avatar")}<span class="rail-account__copy"><strong>${escapeHTML(account.displayName)}</strong><span class="rail-account__plan">${renderPlanLine(account)}</span></span><span class="rail-account__chevron" aria-hidden="true">${renderGlyph("chevron")}</span></button></div>`;
}

export function renderAccountChooser(account: TestAccount | undefined): string {
  const options = TEST_ACCOUNTS.map((candidate) => {
    const active = account?.id === candidate.id;
    return `<li><button class="account-option${active ? " account-option--active" : ""}" type="button" data-action="choose-account" data-account-id="${escapeHTML(candidate.id)}"${active ? ' aria-current="true"' : ""} data-liquid="bar">${renderTile({ text: candidate.initials }, "graphite", "rail-tile--avatar")}<span class="account-option__copy"><strong>${escapeHTML(candidate.displayName)}</strong><small>${escapeHTML(candidate.email)}</small></span><span class="account-option__chips">${renderPlanChips(candidate)}</span><span class="account-option__check" aria-hidden="true">${active ? "✓" : ""}</span>${active ? '<span class="sr-only">Current account</span>' : ""}</button></li>`;
  }).join("");
  const signOut = account ? `<button class="btn account-chooser__signout" type="button" data-action="sign-out" data-liquid="button">Sign out</button>` : "";
  return `<div class="account-chooser" data-account-chooser><div class="account-chooser__backdrop" data-action="close-account-chooser"></div><section class="account-chooser__panel glass" role="dialog" aria-modal="true" aria-labelledby="account-chooser-title" aria-describedby="account-chooser-note"><header class="account-chooser__header"><div><span class="eyebrow">Marketplace</span><h2 id="account-chooser-title">Choose an account</h2></div><button class="account-chooser__close" type="button" data-action="close-account-chooser" aria-label="Close account chooser" data-liquid="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="m6.5 6.5 11 11m0-11-11 11"/></svg></button></header><p class="account-chooser__note" id="account-chooser-note">${escapeHTML(TEST_ACCOUNT_NOTE)}</p><ul class="account-chooser__list">${options}</ul>${signOut}</section></div>`;
}

export interface RailShellOptions {
  brandHref: string;
  search?: string;
  navigation: string;
  library?: string;
  footer: string;
  layout: RailLayout;
  announcement?: string;
}

export function renderRailShell(options: RailShellOptions): string {
  const { collapsed, width } = options.layout;
  const hidden = collapsed ? ' inert aria-hidden="true"' : "";
  const label = collapsed ? "Show sidebar" : "Hide sidebar";
  const toggle = (className: string): string => `<button class="${className}" type="button" data-action="toggle-rail" aria-expanded="${!collapsed}" aria-controls="marketplace-rail" aria-keyshortcuts="Alt+S" aria-label="${label}" title="${label} (Alt+S)">${renderGlyph("sidebar")}</button>`;
  const brand = `<a class="rail-brand" href="${escapeHTML(options.brandHref)}" data-app-route><img class="rail-logo" src="${RAIL_LOGO_SRC}" width="36" height="36" alt=""><span class="rail-brand__name"><strong>Tosh</strong><small>Marketplace</small></span></a>`;
  const menuButton = `<button class="rail-menu-button" type="button" data-action="toggle-menu" aria-expanded="false" aria-controls="marketplace-menu"><span class="sr-only">Open marketplace menu</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></button>`;
  const resizer = `<div class="rail-resizer" role="separator" aria-orientation="vertical" aria-label="Sidebar width" aria-controls="marketplace-rail" aria-valuenow="${width}" aria-valuemin="${RAIL_WIDTH_MIN}" aria-valuemax="${RAIL_WIDTH_MAX}" tabindex="0" data-rail-resizer></div>`;
  const menu = `<div class="marketplace-rail__navigation" id="marketplace-menu" data-mobile-menu role="dialog" aria-modal="false" aria-label="Marketplace menu" aria-hidden="false"><div class="rail-navigation__scroll"><div class="rail-navigation__links">${options.navigation}</div>${options.library ?? ""}</div><footer class="marketplace-rail__footer">${options.footer}</footer></div>`;
  return `<aside class="marketplace-rail glass" id="marketplace-rail" data-glass="refract" data-glass-strength="30" data-glass-bezel="22" aria-label="Marketplace sidebar"${hidden}><div class="marketplace-rail__header"><div class="rail-brand-row">${brand}${toggle("rail-toggle")}${menuButton}</div>${options.search ?? ""}</div>${menu}${resizer}</aside>${toggle("rail-reveal")}<p class="sr-only" role="status" data-rail-status>${escapeHTML(options.announcement ?? "")}</p>`;
}

export function trapTab(event: KeyboardEvent, container: Element): void {
  const focusable = [...container.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((element) => element.getClientRects().length > 0);
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!first || !last) {
    event.preventDefault();
    return;
  }
  const active = container.ownerDocument.activeElement;
  if (!container.contains(active)) {
    event.preventDefault();
    first.focus();
  } else if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

function keyOf(element: Element): string | undefined {
  return element.id || element.getAttribute("data-morph-key") || element.getAttribute("data-marketplace-tab") || element.getAttribute("data-account-id") || undefined;
}

function patchAttributes(from: Element, to: Element): void {
  const managed = from.hasAttribute("data-liquid") || from.hasAttribute("data-glass") || from.hasAttribute("data-segment-thumb");
  for (const { name } of [...from.attributes]) {
    if (managed && (name === "style" || name === "data-glass-live")) continue;
    if (!to.hasAttribute(name)) from.removeAttribute(name);
  }
  for (const { name, value } of [...to.attributes]) {
    if (managed && name === "style") continue;
    if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  }
  if (from instanceof HTMLInputElement && to instanceof HTMLInputElement) {
    if (from.value !== to.value) from.value = to.value;
    if (from.checked !== to.checked) from.checked = to.checked;
  } else if (from instanceof HTMLTextAreaElement && to instanceof HTMLTextAreaElement) {
    if (from.value !== to.value) from.value = to.value;
  }
}

function sameKind(from: Node, to: Node): boolean {
  if (from.nodeType !== to.nodeType) return false;
  if (from.nodeType !== Node.ELEMENT_NODE) return true;
  const left = from as Element;
  const right = to as Element;
  return left.localName === right.localName && left.namespaceURI === right.namespaceURI && keyOf(left) === keyOf(right);
}

function morphNode(from: Node, to: Node): void {
  if (from.nodeType !== Node.ELEMENT_NODE) {
    if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue;
    return;
  }
  const current = from as Element;
  patchAttributes(current, to as Element);
  if (current instanceof HTMLTextAreaElement) return;
  morphChildren(current, to as Element);
}

export function morphChildren(from: ParentNode & Node, to: ParentNode & Node): void {
  const incoming = [...to.childNodes];
  incoming.forEach((node, index) => {
    const existing = from.childNodes[index];
    if (!existing) {
      from.appendChild(node);
      return;
    }
    if (sameKind(existing, node)) {
      morphNode(existing, node);
      return;
    }
    const keyed = node.nodeType === Node.ELEMENT_NODE && keyOf(node as Element) ? [...from.childNodes].slice(index + 1).find((candidate) => sameKind(candidate, node)) : undefined;
    if (keyed) {
      from.insertBefore(keyed, existing);
      morphNode(keyed, node);
      return;
    }
    from.replaceChild(node, existing);
  });
  while (from.childNodes.length > incoming.length) from.removeChild(from.lastChild!);
}

export function morphInto(root: HTMLElement, html: string): void {
  const template = root.ownerDocument.createElement("template");
  template.innerHTML = html;
  morphChildren(root, template.content);
}
