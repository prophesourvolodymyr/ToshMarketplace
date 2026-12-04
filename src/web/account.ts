import { escapeHTML as escapeText, morphInto, renderAccountCard, renderAccountChooser, renderRailLink, renderRailShell } from "./chrome";
import { createShellController } from "./shell-controller";
import type { TestAccount } from "./test-accounts";

type RecordValue = Record<string, unknown>;

type AccountProjection = {
  id: string;
  displayName: string;
  lifecycle: string;
  developerStatus: string;
  publisherID?: string;
  provider?: { kind: string; availability: string; state: string };
  selfDeclaredCountry?: string;
  preferredPayoutCurrency?: string;
  safeRestrictionReason?: string;
  updatedAt?: string;
};

type PublisherProjection = {
  publisherID: string;
  accountID: string;
  namespace: string;
  displayName: string;
  supportContact: string;
  supportURL: string;
  sourceRepositoryURL?: string;
  licenseIdentifier: string;
  licenseURL?: string;
  privacyPolicyURL?: string;
  termsVersion: string;
  termsAcceptedAt?: string;
  signingEnrollmentState: string;
  signingEnrollmentReference?: string;
  selfDeclaredCountry?: string;
  preferredPayoutCurrency?: string;
  status: string;
  developerStatus: string;
  updatedAt?: string;
};

type AccountPayload = { account: AccountProjection; publisher?: PublisherProjection };
type DashboardPayload = {
  providerState: string;
  stale: boolean;
  account: AccountProjection;
  publisher?: PublisherProjection;
  products: readonly RecordValue[];
  earnings: RecordValue;
  statements: readonly RecordValue[];
  withdrawal: RecordValue;
  capabilities: RecordValue;
};

type View = "account" | "dashboard";
type LoadState = "signed-out" | "loading" | "ready" | "error";

const fixtureToken = "fixture-account-token";
const root = document.querySelector<HTMLElement>("#app") ?? document.body;
let view: View = window.location.pathname.startsWith("/publishers/") ? "dashboard" : "account";
let state: LoadState = "signed-out";
let accountPayload: AccountPayload | undefined;
let dashboardPayload: DashboardPayload | undefined;
let errorMessage = "";
let notice = "";
let loadToken = 0;

function escapeHTML(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
}

function record(value: unknown): RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as RecordValue : {};
}

function text(value: unknown, fallback = "—"): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function numberValue(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function statusLabel(value: unknown): string {
  return text(value, "unknown").replace(/-/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function money(cents: unknown, currency = "USD"): string {
  return new Intl.NumberFormat(undefined, { style: "currency", currency, minimumFractionDigits: 2 }).format(numberValue(cents) / 100);
}

function idempotencyKey(prefix: string): string {
  const suffix = typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${suffix}`;
}

async function request(path: string, init: RequestInit = {}): Promise<unknown> {
  const headers = new Headers(init.headers);
  headers.set("accept", "application/json");
  headers.set("authorization", `Bearer ${fixtureToken}`);
  const response = await fetch(path, { ...init, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const failure = record(body).error;
    const detail = record(failure).message;
    throw new Error(typeof detail === "string" ? detail : `Private Marketplace request failed (${response.status}).`);
  }
  return body;
}

function fixtureBadge(): string {
  return `<span class="economy-fixture-badge" role="status">Local fixture · no live account or payout provider</span>`;
}

function rail(): string {
  const publisherID = accountPayload?.publisher?.publisherID ?? dashboardPayload?.publisher?.publisherID;
  const dashboardLink = publisherID ? `/publishers/${encodeURIComponent(publisherID)}/dashboard` : "/account";
  const current = shell.view;
  const workspace = [
    renderRailLink({ label: "Account & status", href: "/account", glyph: "person", family: "graphite", selected: view === "account" }),
    renderRailLink({ label: "Publisher workspace", href: dashboardLink, glyph: "work", family: "violet", selected: view === "dashboard" }),
  ].join("");
  return renderRailShell({
    brandHref: "/catalog",
    navigation: `<nav class="marketplace-rail__nav" aria-label="Private marketplace sections"><p class="rail-section-label">Workspace</p><ul>${workspace}</ul><p class="rail-section-label">Public</p><ul>${renderRailLink({ label: "Discover catalog", href: "/catalog", glyph: "discover", family: "blue", selected: false })}</ul></nav>`,
    footer: renderAccountCard(current.account),
    layout: current.rail,
    announcement: current.announcement,
  });
}

function layout(content: string): string {
  const { account, chooserOpen } = shell.view;
  return `<div class="marketplace-app marketplace-app--economy"${chooserOpen ? " inert" : ""}>${rail()}<div class="marketplace-workspace"><main class="marketplace-page economy-page" data-state="${escapeHTML(state)}"><div class="page-width">${fixtureBadge()}${content}</div></main></div></div>${chooserOpen ? renderAccountChooser(account) : ""}`;
}

function loadingView(): string {
  return layout(`<section class="economy-loading" aria-busy="true" aria-live="polite"><span class="eyebrow">Private workspace</span><h1>Loading your safe account projection</h1><div class="economy-skeleton-grid"><span></span><span></span><span></span></div></section>`);
}

function signedOutView(): string {
  return layout(`<section class="economy-state economy-state--signed-out" aria-labelledby="account-title"><span class="eyebrow">Authenticated workspace</span><h1 id="account-title">Your account, on your terms.</h1><p>Public discovery stays open. Sign in only when you need Developer Status, publisher settings, product submissions, earnings projections, or withdrawal controls.</p><div class="economy-state__actions"><button class="btn btn--small" type="button" data-action="open-account-chooser" data-liquid="button" aria-haspopup="dialog">Sign in to Tosh account</button><a class="button button--secondary" href="/catalog">Keep browsing</a></div><p class="economy-safe-copy">The development preview uses a visibly marked local account fixture. It is not production authentication.</p></section>`);
}

function errorView(): string {
  return layout(`<section class="economy-state economy-state--error" role="alert" aria-live="assertive"><span class="eyebrow">Private workspace</span><h1>We could not load this safe projection.</h1><p>${escapeHTML(errorMessage)}</p><div class="economy-state__actions"><button class="button button--primary" type="button" data-action="retry">Retry</button><a class="button button--secondary" href="/catalog">Return to public catalog</a></div></section>`);
}

function accountStatusCopy(status: string): { title: string; body: string; tone: string } {
  const copy: Record<string, { title: string; body: string; tone: string }> = {
    off: { title: "Developer Status is off", body: "Create a publisher namespace and complete the free signing enrollment path when you are ready to submit public work. No paid plan, KYC, bank account, or payout setup is required.", tone: "neutral" },
    enabling: { title: "Developer Status is enabling", body: "The request is pending. Duplicate controls stay disabled until the same idempotency-safe operation is resolved.", tone: "pending" },
    enabled: { title: "Developer Status is enabled", body: "Your publisher workspace can manage drafts and submissions. Existing public releases remain separate from account controls.", tone: "success" },
    restricted: { title: "Developer Status is restricted", body: "New submissions and protected edits are paused. Review the safe support path below; private security decisions are not shown here.", tone: "warning" },
    suspended: { title: "Developer Status is suspended", body: "Publishing and withdrawal actions are paused while the account remains protected. Existing release history is retained.", tone: "danger" },
    "disabled-by-owner": { title: "Developer Status is disabled by you", body: "Existing releases remain readable. Re-enable only after reviewing your publisher metadata and signing enrollment.", tone: "neutral" },
    "provider-unavailable": { title: "Account provider unavailable", body: "The last safe local state remains visible. Retry later; no destructive transition was inferred.", tone: "warning" },
  };
  return copy[status] ?? { title: "Developer Status needs attention", body: "The current safe state is shown without exposing provider details.", tone: "warning" };
}

function profileForm(publisher: PublisherProjection | undefined, account: AccountProjection, enabled: boolean): string {
  const profile = publisher;
  const testLock = shell.view.account !== undefined && shell.view.account.developer === undefined;
  const disabled = testLock || account.lifecycle === "suspended" || account.lifecycle === "removed" || account.developerStatus === "restricted" || account.developerStatus === "suspended" || account.developerStatus === "provider-unavailable";
  return `<form class="economy-form" data-account-form><div class="section-heading"><div><span class="eyebrow">Publisher profile</span><h2>${enabled ? "Keep your public defaults current" : "Set up a publisher namespace"}</h2></div><span class="economy-form__required">Required fields marked *</span></div><div class="economy-form__grid"><label>Namespace *<input name="namespace" required pattern="[a-z][a-z0-9-]{2,31}" value="${escapeHTML(profile?.namespace ?? "field-guide")}" ${profile ? "readonly" : ""}></label><label>Display name *<input name="displayName" required value="${escapeHTML(profile?.displayName ?? account.displayName)}"></label><label>Support contact *<input name="supportContact" required value="${escapeHTML(profile?.supportContact ?? "support@example.com")}"></label><label>Support URL *<input name="supportURL" type="url" required value="${escapeHTML(profile?.supportURL ?? "https://example.com/support")}"></label><label>Source repository<input name="sourceRepositoryURL" type="url" value="${escapeHTML(profile?.sourceRepositoryURL ?? "https://github.com/example/project")}"></label><label>License default *<input name="licenseIdentifier" required value="${escapeHTML(profile?.licenseIdentifier ?? "MIT")}"></label><label>License URL<input name="licenseURL" type="url" value="${escapeHTML(profile?.licenseURL ?? "https://spdx.org/licenses/MIT.html")}"></label><label>Self-declared country<input name="selfDeclaredCountry" maxlength="2" pattern="[A-Z]{2}" value="${escapeHTML(profile?.selfDeclaredCountry ?? account.selfDeclaredCountry ?? "US")}"><small>Availability messaging only; not verified identity.</small></label><label>Preferred payout currency<input name="preferredPayoutCurrency" maxlength="3" pattern="[A-Z]{3}" value="${escapeHTML(profile?.preferredPayoutCurrency ?? account.preferredPayoutCurrency ?? "USD")}"><small>Availability messaging only; not payout capability.</small></label></div><label class="economy-check"><input name="termsAccepted" type="checkbox" ${profile?.termsAcceptedAt ? "checked" : ""}> I accept the current publisher terms (${escapeHTML(profile?.termsVersion ?? "publisher-terms-2026-01")}).</label><label>Signing enrollment reference *<input name="signingEnrollmentReference" required value="${escapeHTML(profile?.signingEnrollmentReference ?? "fixture-signing-enrollment")}"><small>External enrollment reference only. No key material is stored here.</small></label><button class="button button--primary" type="submit" ${disabled ? "disabled" : ""}>${enabled ? "Save publisher settings" : "Enable Developer Status"}</button><p class="form-status" data-form-status role="status" aria-live="polite">${escapeHTML(notice)}</p></form>`;
}

function renderAccount(): string {
  if (!accountPayload) return signedOutView();
  const account = accountPayload.account;
  const publisher = accountPayload.publisher;
  const status = accountStatusCopy(account.developerStatus);
  const enabled = account.developerStatus === "enabled";
  const dashboardLink = publisher ? `/publishers/${encodeURIComponent(publisher.publisherID)}/dashboard` : "#";
  return layout(`<header class="economy-header"><div><span class="eyebrow">Tosh account</span><h1>Account & Developer Status</h1><p>Authenticated projection for <strong>${escapeHTML(account.displayName)}</strong>. Only safe account, publisher, and availability fields appear here.</p></div><div class="economy-header__actions"><a class="button button--secondary" href="/catalog">Public catalog</a>${publisher ? `<a class="button button--primary" href="${escapeHTML(dashboardLink)}">Open publisher workspace</a>` : ""}</div></header><section class="economy-status-card economy-status-card--${escapeHTML(status.tone)}"><div><span class="status-pill status-pill--${escapeHTML(status.tone)}">${escapeHTML(statusLabel(account.developerStatus))}</span><h2>${escapeHTML(status.title)}</h2><p>${escapeHTML(status.body)}</p>${account.safeRestrictionReason ? `<p class="safe-reason">Safe reason: ${escapeHTML(account.safeRestrictionReason)}</p>` : ""}</div><dl class="economy-facts"><div><dt>Account lifecycle</dt><dd>${escapeHTML(statusLabel(account.lifecycle))}</dd></div><div><dt>Provider state</dt><dd>${escapeHTML(statusLabel(account.provider?.state ?? "fresh"))}</dd></div><div><dt>Publisher</dt><dd>${escapeHTML(publisher?.namespace ?? "Not configured")}</dd></div></dl></section>${publisher ? `<section class="economy-panel"><div class="economy-panel__heading"><div><span class="eyebrow">Publisher identity</span><h2>${escapeHTML(publisher.displayName)}</h2></div><span class="status-pill status-pill--success">${escapeHTML(statusLabel(publisher.status))}</span></div><dl class="economy-facts economy-facts--wide"><div><dt>Namespace</dt><dd>${escapeHTML(publisher.namespace)}</dd></div><div><dt>Support</dt><dd>${escapeHTML(publisher.supportContact)}</dd></div><div><dt>Terms</dt><dd>${escapeHTML(publisher.termsVersion)}</dd></div><div><dt>Signing enrollment</dt><dd>${escapeHTML(statusLabel(publisher.signingEnrollmentState))}</dd></div><div><dt>Country</dt><dd>${escapeHTML(publisher.selfDeclaredCountry ?? "Not declared")}</dd></div><div><dt>Currency</dt><dd>${escapeHTML(publisher.preferredPayoutCurrency ?? "Not declared")}</dd></div></dl></section>` : ""}${enabled ? `<section class="economy-panel economy-panel--action"><div class="economy-panel__heading"><div><span class="eyebrow">Account control</span><h2>Disable Developer Status</h2></div><button class="button button--danger" type="button" data-action="disable-status">Disable</button></div><p>Disabling blocks new submissions and protected publisher edits. It does not unpublish, delete, or rewrite existing releases.</p></section>` : ""}${profileForm(publisher, account, enabled)}<p class="economy-safe-copy">Need recovery, appeal, merge, or transfer support? Use the support contact shown in the publisher projection. These local controls never expose email secrets, KYC, bank details, reviewer prompts, or provider payloads.</p>`);
}

function productLifecycle(product: RecordValue): string {
  return statusLabel(product.lifecycle ?? product.publicationStatus ?? "draft");
}

function renderProduct(product: RecordValue): string {
  const components = Array.isArray(product.components) ? product.components : [];
  const releases = components.flatMap((component) => {
    const row = record(component);
    return Array.isArray(row.releases) ? row.releases : [];
  }).map(record);
  const submissionStatuses = Array.isArray(product.submissionStatuses) ? product.submissionStatuses : [];
  return `<article class="dashboard-product"><div class="dashboard-product__top"><div><span class="eyebrow">Product</span><h3>${escapeHTML(text(product.name, "Unnamed product"))}</h3><p>${escapeHTML(text(product.shortDescription))}</p></div><span class="status-pill status-pill--${escapeHTML(String(product.lifecycle ?? "draft"))}">${escapeHTML(productLifecycle(product))}</span></div><dl class="economy-facts economy-facts--wide"><div><dt>Source / license</dt><dd>${escapeHTML(text(product.licenseIdentifier))}</dd></div><div><dt>Components</dt><dd>${escapeHTML(components.length)}</dd></div><div><dt>Releases</dt><dd>${escapeHTML(releases.length)}</dd></div><div><dt>Review state</dt><dd>${escapeHTML(statusLabel(submissionStatuses[0] ?? "not submitted"))}</dd></div></dl>${releases.length > 0 ? `<ul class="dashboard-release-list">${releases.map((release) => { const row = record(release); return `<li><strong>v${escapeHTML(text(row.version))}</strong><span>${escapeHTML(statusLabel(row.status))}</span><small>${escapeHTML(text(row.releaseNotes))}</small></li>`; }).join("")}</ul>` : `<p class="muted-copy">No release projection yet. Draft work remains private.</p>`}</article>`;
}

function renderEarnings(earnings: RecordValue): string {
  const balance = record(earnings.balance);
  const periods = Array.isArray(earnings.periods) ? earnings.periods.map(record) : [];
  const currency = text(earnings.currency, "USD");
  const periodRows = periods.map((period) => {
    const allocations = Array.isArray(period.allocationLines) ? period.allocationLines.map(record) : [];
    const firstAllocation = allocations[0] ?? {};
    return `<article class="period-row"><div><span class="eyebrow">${escapeHTML(text(period.plan))}</span><h3>${escapeHTML(text(period.periodStart))} — ${escapeHTML(text(period.periodEnd))}</h3><p>${escapeHTML(statusLabel(period.periodStatus))} · Policy ${escapeHTML(text(period.policyVersion))}</p></div><dl class="period-metrics"><div><dt>Receipts</dt><dd>${escapeHTML(money(period.netDistributableReceiptsCents, text(period.currency, currency)))}</dd></div><div><dt>Units</dt><dd>${escapeHTML(numberValue(period.qualifiedUnits))} / ${escapeHTML(numberValue(period.unitDenominator))}</dd></div><div><dt>Favorite boost</dt><dd>${escapeHTML(numberValue(period.favoriteBoostUnits))}</dd></div><div><dt>Allocation</dt><dd>${escapeHTML(money(firstAllocation.allocationCents, text(period.currency, currency)))}</dd></div></dl></article>`;
  }).join("");
  return `<section class="economy-panel" aria-labelledby="earnings-title"><div class="economy-panel__heading"><div><span class="eyebrow">Earnings overview</span><h2 id="earnings-title">Aggregate, policy-versioned projections</h2></div><span class="status-pill status-pill--${escapeHTML(String(earnings.providerState === "local-preview" ? "neutral" : "warning"))}">${escapeHTML(statusLabel(earnings.providerState))}</span></div><div class="balance-grid"><div><span>Available</span><strong>${escapeHTML(money(balance.availableCents, currency))}</strong></div><div><span>Pending</span><strong>${escapeHTML(money(balance.pendingCents, currency))}</strong></div><div><span>Paid</span><strong>${escapeHTML(money(balance.paidCents, currency))}</strong></div><div><span>Held</span><strong>${escapeHTML(money(balance.heldCents, currency))}</strong></div></div><div class="period-list">${periodRows || `<p class="muted-copy">No earnings statement exists yet. No payment is promised.</p>`}</div></section>`;
}

function renderStatements(statements: readonly RecordValue[], publisherID: string): string {
  return `<section class="economy-panel" aria-labelledby="statements-title"><div class="economy-panel__heading"><div><span class="eyebrow">Statements</span><h2 id="statements-title">Immutable closed-period records</h2></div></div>${statements.length > 0 ? `<div class="statement-list">${statements.map((statement) => { const id = text(statement.id); return `<article class="statement-row"><div><strong>${escapeHTML(id)}</strong><p>${escapeHTML(text(statement.periodStart))} — ${escapeHTML(text(statement.periodEnd))} · ${escapeHTML(statusLabel(statement.plan))}</p><small>Policy ${escapeHTML(text(statement.policyVersion))} · Reserve ${escapeHTML(money(statement.reserveCents, text(statement.currency, "USD")))} · Adjustment ${escapeHTML(money(statement.adjustmentCents, text(statement.currency, "USD")))}</small></div><a class="button button--secondary" href="/v1/publishers/${encodeURIComponent(publisherID)}/statements/${encodeURIComponent(id)}?format=download" target="_blank" rel="noreferrer">Download safe text</a></article>`; }).join("")}</div>` : `<p class="muted-copy">No closed periods are available.</p>`}</section>`;
}

function renderWithdrawal(withdrawal: RecordValue, publisherID: string): string {
  const availability = record(withdrawal.availability);
  const request = record(withdrawal.request);
  const currency = text(availability.currency, "USD");
  const available = numberValue(withdrawal.availableBalanceCents);
  const blocked = availability.countryAvailable !== true || availability.currencyAvailable !== true || available <= 0 || Boolean(request.id);
  return `<section class="economy-panel economy-panel--withdrawal" aria-labelledby="withdrawal-title"><div class="economy-panel__heading"><div><span class="eyebrow">Withdrawal</span><h2 id="withdrawal-title">External provider boundary</h2></div><span class="status-pill status-pill--${escapeHTML(request.status ? "pending" : availability.countryAvailable === false ? "warning" : "neutral")}">${escapeHTML(statusLabel(request.status ?? "not-requested"))}</span></div><p>${escapeHTML(text(availability.safeMessage, "Availability is shown from self-declared country and currency metadata only."))}</p><dl class="economy-facts economy-facts--wide"><div><dt>Available balance</dt><dd>${escapeHTML(money(available, currency))}</dd></div><div><dt>Country</dt><dd>${escapeHTML(text(availability.country, "Not declared"))}</dd></div><div><dt>Currency</dt><dd>${escapeHTML(currency)}</dd></div><div><dt>Provider</dt><dd>${escapeHTML(text(withdrawal.providerState))}</dd></div></dl>${request.id ? `<div class="withdrawal-request" role="status"><strong>${escapeHTML(statusLabel(request.status))}</strong><p>${escapeHTML(text(request.safeMessage))}</p><span>Requested ${escapeHTML(money(request.amountCents, text(request.currency, currency)))} · frozen: ${escapeHTML(Boolean(request.frozen))}</span></div>` : `<form class="withdrawal-form" data-withdrawal-form><label>Amount to request *<input name="amountCents" type="number" min="1" max="${escapeHTML(available)}" value="${escapeHTML(available)}" required></label><label>Included periods<input name="includedPeriodIDs" value="" placeholder="period ID, comma separated"></label><button class="button button--primary" type="submit" ${blocked ? "disabled" : ""}>Request local-preview withdrawal</button><p class="form-status" data-withdrawal-status role="status" aria-live="polite">${blocked ? "Withdrawal waits for available balance and provider-ready country/currency state." : "No real payout or transfer will be created in this local adapter."}</p></form>`}<p class="economy-safe-copy">Tosh never renders a fake KYC form. Hosted onboarding, provider minimums, fees, verification, holds, reversals, and payout capability stay external and explicit.</p></section>`;
}

function developerOffView(account: TestAccount): string {
  return layout(`<section class="economy-state economy-state--off" aria-labelledby="developer-off-title"><span class="eyebrow">Publisher workspace</span><h1 id="developer-off-title">Developer Mode is off for ${escapeText(account.displayName)}.</h1><p>This test account has no publisher workspace. Choose Nova Test, whose Developer Status is active, to preview the publisher workspace.</p><div class="economy-state__actions"><button class="btn btn--small" type="button" data-action="open-account-chooser" data-liquid="button" aria-haspopup="dialog">Choose account</button><a class="button button--secondary" href="/account">Account settings</a></div></section>`);
}

function renderDashboard(): string {
  if (!dashboardPayload) return shell.view.account && !shell.view.account.developer ? developerOffView(shell.view.account) : signedOutView();
  const dashboard = dashboardPayload;
  const publisherID = text(dashboard.publisher?.publisherID, "publisher");
  const products = dashboard.products.length > 0 ? dashboard.products.map(renderProduct).join("") : `<div class="economy-empty"><h3>No private products yet</h3><p>Enable Developer Status and create a draft before submitting work.</p></div>`;
  return layout(`<header class="economy-header"><div><span class="eyebrow">Publisher workspace</span><h1>${escapeHTML(text(dashboard.publisher?.displayName, "Publisher dashboard"))}</h1><p>Private F04 product projections and deterministic F05 economy boundaries for <strong>${escapeHTML(publisherID)}</strong>.</p></div><div class="economy-header__actions"><span class="status-pill status-pill--success">${escapeHTML(statusLabel(dashboard.account.developerStatus))}</span><a class="button button--secondary" href="/account">Account settings</a></div></header><section class="dashboard-header-card"><div><span class="eyebrow">Publisher status</span><h2>${escapeHTML(statusLabel(dashboard.publisher?.status))}</h2><p>${escapeHTML(dashboard.stale ? "Some provider projections are stale; the last safe state remains visible." : "Local projection is current for this fixture.")}</p></div><a class="button button--secondary" href="${escapeHTML(dashboard.publisher?.supportURL ?? "/account")}">Support</a></section><section class="economy-panel" aria-labelledby="products-title"><div class="economy-panel__heading"><div><span class="eyebrow">Products & releases</span><h2 id="products-title">Private publishing surface</h2></div><span class="status-pill status-pill--neutral">${escapeHTML(dashboard.products.length)} products</span></div><div class="dashboard-products">${products}</div></section>${renderEarnings(record(dashboard.earnings))}${renderStatements(dashboard.statements, publisherID)}${renderWithdrawal(record(dashboard.withdrawal), publisherID)}<section class="economy-panel economy-panel--settings"><div class="economy-panel__heading"><div><span class="eyebrow">Publisher settings</span><h2>Safe defaults and policy context</h2></div><a class="button button--secondary" href="/account">Edit settings</a></div><dl class="economy-facts economy-facts--wide"><div><dt>Namespace</dt><dd>${escapeHTML(text(dashboard.publisher?.namespace))}</dd></div><div><dt>License default</dt><dd>${escapeHTML(text(dashboard.publisher?.licenseIdentifier))}</dd></div><div><dt>Terms version</dt><dd>${escapeHTML(text(dashboard.publisher?.termsVersion))}</dd></div><div><dt>Favorite-app policy</dt><dd>Aggregate boost units only</dd></div></dl></section>`);
}

function render(): void {
  morphInto(root, state === "signed-out" ? signedOutView() : state === "loading" ? loadingView() : state === "error" ? errorView() : view === "account" ? renderAccount() : renderDashboard());
  shell.afterRender();
}

function personalize(payload: AccountPayload, active: TestAccount): AccountPayload {
  const account = { ...payload.account, displayName: active.displayName };
  if (!active.developer) return { account: { ...account, developerStatus: "off" } };
  return { account, publisher: payload.publisher ? { ...payload.publisher, displayName: active.developer.publisherName } : undefined };
}

async function load(): Promise<void> {
  const active = shell.view.account;
  const token = ++loadToken;
  if (!active) {
    state = "signed-out";
    render();
    return;
  }
  state = "loading";
  errorMessage = "";
  render();
  try {
    if (view === "account") {
      const result = record(await request("/v1/account"));
      if (token !== loadToken) return;
      accountPayload = personalize({ account: record(result.account) as unknown as AccountProjection, publisher: result.publisher ? record(result.publisher) as unknown as PublisherProjection : undefined }, active);
      notice = active.developer ? "" : "Test accounts keep Developer Mode off here. Choose Nova Test to preview Developer Status.";
    } else if (!active.developer) {
      dashboardPayload = undefined;
    } else {
      const match = window.location.pathname.match(/^\/publishers\/([^/]+)\/dashboard\/?$/);
      const publisherSegment = match?.[1];
      if (!publisherSegment) throw new Error("Publisher workspace route not found.");
      const result = record(await request(`/v1/publishers/${encodeURIComponent(decodeURIComponent(publisherSegment))}/dashboard`));
      if (token !== loadToken) return;
      const payload = result as unknown as DashboardPayload;
      dashboardPayload = { ...payload, account: { ...payload.account, displayName: active.displayName }, publisher: payload.publisher ? { ...payload.publisher, displayName: active.developer.publisherName } : undefined };
    }
    state = "ready";
  } catch (error) {
    if (token !== loadToken) return;
    state = "error";
    errorMessage = error instanceof Error ? error.message : "Private marketplace request failed.";
  }
  render();
}

function formBody(form: HTMLFormElement): RecordValue {
  const data = new FormData(form);
  const list = (key: string): string => String(data.get(key) ?? "").trim();
  return { namespace: list("namespace"), displayName: list("displayName"), supportContact: list("supportContact"), supportURL: list("supportURL"), sourceRepositoryURL: list("sourceRepositoryURL"), licenseIdentifier: list("licenseIdentifier"), licenseURL: list("licenseURL"), privacyPolicyURL: list("privacyPolicyURL"), termsVersion: "publisher-terms-2026-01", termsAccepted: data.get("termsAccepted") === "on", signingEnrollmentReference: list("signingEnrollmentReference"), selfDeclaredCountry: list("selfDeclaredCountry").toUpperCase(), preferredPayoutCurrency: list("preferredPayoutCurrency").toUpperCase() };
}

async function submitAccountForm(form: HTMLFormElement): Promise<void> {
  const button = form.querySelector<HTMLButtonElement>("button[type=submit]");
  if (button) button.disabled = true;
  const status = form.querySelector<HTMLElement>("[data-form-status]");
  if (status) status.textContent = "Saving safely…";
  try {
    const account = accountPayload?.account;
    const enabled = account?.developerStatus === "enabled";
    const body = formBody(form);
    const result = await request(enabled ? "/v1/account/publisher" : "/v1/account/developer-status", { method: enabled ? "PUT" : "POST", headers: { "content-type": "application/json", "idempotency-key": idempotencyKey(enabled ? "publisher-profile" : "developer-status") }, body: JSON.stringify(enabled ? body : { ...body, action: "enable" }) });
    const payload = record(result);
    accountPayload = { account: record(payload.account) as unknown as AccountProjection, publisher: payload.publisher ? record(payload.publisher) as unknown as PublisherProjection : undefined };
    notice = "Saved. Repeating the same request is safe and does not create a duplicate transition.";
    state = "ready";
  } catch (error) {
    if (status) status.textContent = error instanceof Error ? error.message : "The safe mutation failed.";
  }
  render();
}

async function submitWithdrawalForm(form: HTMLFormElement): Promise<void> {
  const status = form.querySelector<HTMLElement>("[data-withdrawal-status]");
  if (status) status.textContent = "Submitting once with an idempotency key…";
  const match = window.location.pathname.match(/^\/publishers\/([^/]+)\/dashboard\/?$/);
  const publisherSegment = match?.[1];
  if (!publisherSegment) return;
  const data = new FormData(form);
  const periods = String(data.get("includedPeriodIDs") ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  try {
    const result = await request(`/v1/publishers/${encodeURIComponent(decodeURIComponent(publisherSegment))}/withdrawal`, { method: "POST", headers: { "content-type": "application/json", "idempotency-key": idempotencyKey("withdrawal") }, body: JSON.stringify({ amountCents: Number(data.get("amountCents")), includedPeriodIDs: periods, adjustmentCents: 0 }) });
    dashboardPayload = record({ ...dashboardPayload, withdrawal: record(result) }) as unknown as DashboardPayload;
    notice = "Withdrawal request recorded as local preview only.";
    state = "ready";
  } catch (error) {
    if (status) status.textContent = error instanceof Error ? error.message : "Withdrawal request failed.";
  }
  render();
}

const shell = createShellController({
  root,
  window,
  onChange: (change) => {
    if (change === "account") {
      accountPayload = undefined;
      dashboardPayload = undefined;
      notice = "";
      void load();
      return;
    }
    render();
  },
});

root.addEventListener("click", (event) => {
  if (shell.click(event)) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  const action = target.closest<HTMLElement>("[data-action]")?.dataset.action;
  if (action === "retry") {
    event.preventDefault();
    void load();
  } else if (action === "disable-status") {
    event.preventDefault();
    const button = target.closest<HTMLButtonElement>("button");
    if (button) button.disabled = true;
    void request("/v1/account/developer-status", { method: "POST", headers: { "content-type": "application/json", "idempotency-key": idempotencyKey("developer-status-disable") }, body: JSON.stringify({ action: "disable" }) }).then((value) => { const payload = record(value); const active = shell.view.account; const next = { account: record(payload.account) as unknown as AccountProjection, publisher: payload.publisher ? record(payload.publisher) as unknown as PublisherProjection : accountPayload?.publisher }; accountPayload = active ? personalize(next, active) : next; notice = "Developer Status disabled. Existing releases remain intact."; render(); }).catch((error) => { errorMessage = error instanceof Error ? error.message : "The status change failed."; state = "error"; render(); });
  }
});

root.addEventListener("pointerdown", (event) => {
  shell.pointerdown(event);
});

root.addEventListener("dblclick", (event) => {
  shell.dblclick(event);
});

root.addEventListener("submit", (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  if (form.matches("[data-account-form]")) void submitAccountForm(form);
  if (form.matches("[data-withdrawal-form]")) void submitWithdrawalForm(form);
});

void load();
