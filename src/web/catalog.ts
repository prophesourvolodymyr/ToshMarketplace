import type {
  CapabilityDeclaration,
  CatalogPage,
  CatalogProductDetail,
  CatalogProductSummary,
  Host,
  VersionRange,
  WidgetPreview,
} from "../domain";
import {
  COMPATIBILITY_LINE,
  EDITORIAL_PLACEMENTS,
  MARKETPLACE_CATEGORIES,
  MARKETPLACE_TABS,
  MARKETPLACE_UPDATES,
  categoryLabel,
  parseMarketplaceCategory,
  parseMarketplaceTab,
  productLabel,
  productPresentation,
  tabLabel,
  type MarketplaceCategory,
  type MarketplaceTab,
  type ProductAccess,
} from "./marketplace-presentation";
import { TAB_TILE_FAMILY, escapeHTML, morphInto, renderAccountCard, renderAccountChooser, renderRailLink, renderRailShell, renderTile } from "./chrome";
import { createShellController, type ShellChange } from "./shell-controller";
import { DEFAULT_RAIL_LAYOUT, type RailLayout } from "./rail-layout";
import {
  accessChip,
  accessLabel,
  availableUpdates,
  installPreviewOutcome,
  libraryItem,
  libraryOf,
  updateCount,
  type LibraryItem,
  type TestAccount,
} from "./test-accounts";

export type ProductDetailTab = "overview" | "ratings" | "updates" | "privacy";
export const PRODUCT_DETAIL_TABS: readonly ProductDetailTab[] = ["overview", "ratings", "updates", "privacy"];

export function parseProductDetailTab(hash: string): ProductDetailTab {
  const value = hash.replace(/^#/, "").trim().toLowerCase();
  return PRODUCT_DETAIL_TABS.includes(value as ProductDetailTab) ? (value as ProductDetailTab) : "overview";
}

export type CatalogURLState = {
  text: string;
  hostIDs: readonly string[];
  page: number;
  pageSize: number;
  tab?: MarketplaceTab;
  category?: MarketplaceCategory;
};

export type WebRoute =
  | { kind: "catalog"; state: CatalogURLState }
  | { kind: "product"; productID: string; hostID?: string; returnHostIDs: readonly string[]; returnText: string; detailTab?: ProductDetailTab }
  | { kind: "not-found" };

export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 24;
export const MAX_PAGE_SIZE = 100;

function clampInteger(value: number, minimum: number, maximum?: number, fallback = minimum): number {
  if (!Number.isFinite(value)) return fallback;
  const integer = Math.trunc(value);
  if (integer < minimum) return minimum;
  if (maximum !== undefined && integer > maximum) return maximum;
  return integer;
}

function queryNumber(url: URL, key: string, fallback: number, maximum?: number): number {
  const raw = url.searchParams.get(key);
  if (raw === null || raw.trim() === "") return fallback;
  const value = Number(raw);
  return clampInteger(value, 1, maximum, fallback);
}

function queryValues(url: URL, key: string): readonly string[] {
  return [...new Set(url.searchParams.getAll(key).map((value) => value.trim()).filter(Boolean))];
}

function decodePathSegment(value: string): string | undefined {
  try {
    const decoded = decodeURIComponent(value);
    return decoded || undefined;
  } catch {
    return undefined;
  }
}

export function parseRoute(url: URL): WebRoute {
  const pathname = url.pathname === "/" ? "/" : url.pathname.replace(/\/+$/, "");
  if (pathname === "/" || pathname === "/catalog") {
    return {
      kind: "catalog",
      state: {
        text: url.searchParams.get("q") ?? "",
        hostIDs: queryValues(url, "hostID"),
        page: queryNumber(url, "page", DEFAULT_PAGE),
        pageSize: queryNumber(url, "pageSize", DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE),
        tab: parseMarketplaceTab(url.searchParams.get("tab")),
        category: parseMarketplaceCategory(url.searchParams.get("category")),
      },
    };
  }
  if (!pathname.startsWith("/products/")) return { kind: "not-found" };
  const encodedProductID = pathname.slice("/products/".length);
  if (!encodedProductID || encodedProductID.includes("/")) return { kind: "not-found" };
  const productID = decodePathSegment(encodedProductID);
  if (!productID) return { kind: "not-found" };
  const hostIDs = queryValues(url, "hostID");
  return {
    kind: "product",
    productID,
    hostID: hostIDs.length === 1 ? hostIDs[0] : undefined,
    returnHostIDs: hostIDs,
    returnText: url.searchParams.get("q") ?? "",
    detailTab: parseProductDetailTab(url.hash),
  };
}

export function catalogURL(state: CatalogURLState): string {
  const params = new URLSearchParams();
  const tab = parseMarketplaceTab(state.tab);
  const category = parseMarketplaceCategory(state.category);
  if (tab !== "discover") params.set("tab", tab);
  if (state.text) params.set("q", state.text);
  for (const hostID of state.hostIDs) {
    if (hostID) params.append("hostID", hostID);
  }
  if (category !== "all") params.set("category", category);
  const page = clampInteger(state.page, 1, undefined, DEFAULT_PAGE);
  const pageSize = clampInteger(state.pageSize, 1, MAX_PAGE_SIZE, DEFAULT_PAGE_SIZE);
  if (page !== DEFAULT_PAGE) params.set("page", String(page));
  if (pageSize !== DEFAULT_PAGE_SIZE) params.set("pageSize", String(pageSize));
  const query = params.toString();
  return `/catalog${query ? `?${query}` : ""}`;
}

export function productURL(productID: string, _hostID: string | undefined, returnText: string, returnHostIDs: readonly string[] = []): string {
  const params = new URLSearchParams();
  for (const selectedHostID of returnHostIDs) {
    if (selectedHostID) params.append("hostID", selectedHostID);
  }
  if (returnText) params.set("q", returnText);
  const query = params.toString();
  return `/products/${encodeURIComponent(productID)}${query ? `?${query}` : ""}`;
}

export function widgetPreviewURL(widgetID: string): string {
  return `/assets/widget-previews/${encodeURIComponent(widgetID)}.svg`;
}


export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
export type APIEndpoint = "catalog" | "hosts" | "product";

function endpointMessage(endpoint: APIEndpoint, status?: number): string {
  if (endpoint === "product" && status === 404) return "This product is unavailable.";
  if (status === 404) return "This public marketplace route is unavailable.";
  if (status === 429) return "The public marketplace is busy. Retry in a moment.";
  if (endpoint === "catalog") return "The public catalog is temporarily unavailable.";
  if (endpoint === "hosts") return "Host compatibility information is temporarily unavailable.";
  return "This product could not be loaded right now.";
}

export class MarketplaceAPIError extends Error {
  public readonly endpoint: APIEndpoint;
  public readonly status: number | undefined;

  public constructor(endpoint: APIEndpoint, status?: number) {
    super(endpointMessage(endpoint, status));
    this.name = "MarketplaceAPIError";
    this.endpoint = endpoint;
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCatalogPage(value: unknown): CatalogPage<CatalogProductSummary> {
  if (!isRecord(value) || value.apiVersion !== "v1" || !Array.isArray(value.items) || typeof value.page !== "number" || typeof value.pageSize !== "number" || typeof value.total !== "number") {
    throw new Error("Invalid catalog response.");
  }
  return value as unknown as CatalogPage<CatalogProductSummary>;
}

function parseHosts(value: unknown): readonly Host[] {
  if (!Array.isArray(value) || !value.every(isRecord)) throw new Error("Invalid host response.");
  return value as unknown as readonly Host[];
}

function parseProduct(value: unknown): CatalogProductDetail {
  if (!isRecord(value) || typeof value.productID !== "string" || !Array.isArray(value.components)) throw new Error("Invalid product response.");
  return value as unknown as CatalogProductDetail;
}

export interface MarketplaceAPIClient {
  search(state: CatalogURLState): Promise<CatalogPage<CatalogProductSummary>>;
  listHosts(): Promise<readonly Host[]>;
  getProduct(productID: string, hostID?: string): Promise<CatalogProductDetail>;
}

export class MarketplaceAPI implements MarketplaceAPIClient {
  private readonly fetcher: FetchLike;

  public constructor(fetcher: FetchLike = globalThis.fetch.bind(globalThis)) {
    this.fetcher = fetcher;
  }

  private async request<T>(endpoint: APIEndpoint, path: string, parse: (value: unknown) => T): Promise<T> {
    let response: Response;
    try {
      response = await this.fetcher(path, { method: "GET", headers: { accept: "application/json" } });
    } catch {
      throw new MarketplaceAPIError(endpoint);
    }
    if (!response.ok) throw new MarketplaceAPIError(endpoint, response.status);
    try {
      return parse(await response.json());
    } catch {
      throw new MarketplaceAPIError(endpoint, response.status);
    }
  }

  public search(state: CatalogURLState): Promise<CatalogPage<CatalogProductSummary>> {
    const params = new URLSearchParams({
      q: state.text,
      page: String(clampInteger(state.page, 1, undefined, DEFAULT_PAGE)),
      pageSize: String(clampInteger(state.pageSize, 1, MAX_PAGE_SIZE, DEFAULT_PAGE_SIZE)),
    });
    for (const hostID of state.hostIDs) {
      if (hostID) params.append("hostID", hostID);
    }
    return this.request("catalog", `/v1/catalog/products?${params.toString()}`, parseCatalogPage);
  }

  public listHosts(): Promise<readonly Host[]> {
    return this.request("hosts", "/v1/hosts", parseHosts);
  }

  public getProduct(productID: string, hostID?: string): Promise<CatalogProductDetail> {
    const query = hostID ? `?${new URLSearchParams({ hostID }).toString()}` : "";
    return this.request("product", `/v1/products/${encodeURIComponent(productID)}${query}`, parseProduct);
  }
}

export interface HostViewModel {
  id: string;
  displayName: string;
  icon: string;
  packageFormat: string;
  lifecycle: Host["lifecycle"];
  sdkVersion: VersionRange;
  platformVersion: VersionRange;
  downloadURL?: string;
}

export interface CatalogCardViewModel {
  productID: string;
  publisherName: string;
  name: string;
  icon: string;
  shortDescription: string;
  tags: readonly string[];
  widgetCount: number;
  compatibleHostIDs: readonly string[];
  currentVersions: Readonly<Record<string, string>>;
}

export interface CatalogViewModel {
  page: number;
  pageSize: number;
  total: number;
  items: readonly CatalogCardViewModel[];
  hosts: readonly HostViewModel[];
  hostDataAvailable: boolean;
}

export interface PreviewViewModel {
  width: number;
  height: number;
  contentType: WidgetPreview["contentType"];
  label: string;
}

export interface CapabilityViewModel {
  id: string;
  title: string;
  explanation: string;
  risk: CapabilityDeclaration["risk"];
  dataClasses: readonly string[];
}

export interface WidgetViewModel {
  id: string;
  name: string;
  icon: string;
  description: string;
  previewImages: readonly PreviewViewModel[];
  previewURL: string;

  supportedSizes: readonly string[];
  states: readonly string[];
}

export interface CompatibilityViewModel {
  hostID: string;
  packageFormat: string;
  hostVersion: VersionRange;
  sdkVersion: VersionRange;
  platformVersion: VersionRange;
}

export interface ProductComponentViewModel {
  id: string;
  hostID: string;
  packageFormat: string;
  bridgeID: string;
  releaseChannel: string;
  release: {
    id: string;
    version: string;
    releaseNotes: string;
    compatibility: CompatibilityViewModel;
  };
  capabilities: readonly CapabilityViewModel[];
  widgets: readonly WidgetViewModel[];
  installable: false;
}

export interface SafeLinkViewModel {
  label: string;
  href: string;
}

export interface ProductViewModel extends CatalogCardViewModel {
  publisherID: string;
  screenshots: readonly PreviewViewModel[];
  components: readonly ProductComponentViewModel[];
  links: readonly SafeLinkViewModel[];
  selectedHostID?: string;
  selectedHostName?: string;
  selectedHostKnown: boolean;
  selectedHostCompatible?: boolean;
  hosts: readonly HostViewModel[];
  alternativeHosts: readonly HostViewModel[];
  hostDataAvailable: boolean;
}

function stringValue(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function numberValue(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function stringList(value: unknown): readonly string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function mapVersionRange(value: unknown): VersionRange {
  const record = isRecord(value) ? value : {};
  const minimum = stringValue(record.minimum);
  const maximum = typeof record.maximum === "string" ? record.maximum : undefined;
  return maximum ? { minimum, maximum } : { minimum };
}

function mapHost(host: Host): HostViewModel {
  const record = host as unknown as Record<string, unknown>;
  const downloadURL = safeExternalURL(record.downloadURL);
  return {
    id: stringValue(record.id),
    displayName: stringValue(record.displayName, "Unnamed host"),
    icon: stringValue(record.icon, "host"),
    packageFormat: stringValue(record.packageFormat),
    lifecycle: record.lifecycle === "preview" || record.lifecycle === "deprecated" || record.lifecycle === "retired" ? record.lifecycle : "active",
    sdkVersion: mapVersionRange(record.sdkVersion),
    platformVersion: mapVersionRange(record.platformVersion),
    ...(downloadURL ? { downloadURL } : {}),
  };
}

function mapCapability(value: unknown): CapabilityViewModel {
  const record = isRecord(value) ? value : {};
  const risk = record.risk === "low" || record.risk === "medium" || record.risk === "high" || record.risk === "sensitive" ? record.risk : "none";
  return {
    id: stringValue(record.id),
    title: stringValue(record.title, "Declared capability"),
    explanation: stringValue(record.explanation),
    risk,
    dataClasses: stringList(record.dataClasses),
  };
}

function mapPreview(value: unknown, label: string): PreviewViewModel {
  const record = isRecord(value) ? value : {};
  const contentType = record.contentType === "image/jpeg" || record.contentType === "image/webp" ? record.contentType : "image/png";
  return {
    width: Math.max(1, numberValue(record.width, 1)),
    height: Math.max(1, numberValue(record.height, 1)),
    contentType,
    label,
  };
}

function mapWidget(value: unknown): WidgetViewModel {
  const record = isRecord(value) ? value : {};
  const name = stringValue(record.name, "Unnamed widget");
  const id = stringValue(record.id);

  const previews = Array.isArray(record.previewImages) ? record.previewImages.map((preview) => mapPreview(preview, `${name} preview`)) : [];
  return {
    id,
    name,
    icon: stringValue(record.icon, "widget"),
    description: stringValue(record.description),
    previewImages: previews,
    previewURL: widgetPreviewURL(id),
    supportedSizes: stringList(record.supportedSizes),
    states: stringList(record.states),
  };
}

function mapCompatibility(value: unknown): CompatibilityViewModel {
  const record = isRecord(value) ? value : {};
  return {
    hostID: stringValue(record.hostID),
    packageFormat: stringValue(record.packageFormat),
    hostVersion: mapVersionRange(record.hostVersion),
    sdkVersion: mapVersionRange(record.sdkVersion),
    platformVersion: mapVersionRange(record.platformVersion),
  };
}

function mapComponent(value: unknown): ProductComponentViewModel {
  const record = isRecord(value) ? value : {};
  const component = isRecord(record.component) ? record.component : {};
  const release = isRecord(record.release) ? record.release : {};
  const widgets = Array.isArray(record.widgets) ? record.widgets.map(mapWidget) : [];
  const capabilities = Array.isArray(record.capabilities) ? record.capabilities.map(mapCapability) : [];
  return {
    id: stringValue(component.id),
    hostID: stringValue(component.hostID),
    packageFormat: stringValue(component.packageFormat),
    bridgeID: stringValue(component.bridgeID),
    releaseChannel: stringValue(component.releaseChannel),
    release: {
      id: stringValue(release.id),
      version: stringValue(release.version),
      releaseNotes: stringValue(release.releaseNotes),
      compatibility: mapCompatibility(release.compatibility),
    },
    capabilities,
    widgets,
    installable: false,
  };
}

function copyVersions(value: unknown): Readonly<Record<string, string>> {
  const versions: Record<string, string> = Object.create(null) as Record<string, string>;
  if (!isRecord(value)) return versions;
  for (const [hostID, version] of Object.entries(value)) {
    if (typeof version === "string") versions[hostID] = version;
  }
  return versions;
}

function mapCard(value: CatalogProductSummary): CatalogCardViewModel {
  const record = value as unknown as Record<string, unknown>;
  return {
    productID: stringValue(record.productID),
    publisherName: stringValue(record.publisherName, "Unknown publisher"),
    name: stringValue(record.name, "Unnamed product"),
    icon: stringValue(record.icon, "product"),
    shortDescription: stringValue(record.shortDescription),
    tags: stringList(record.tags),
    widgetCount: Math.max(0, Math.trunc(numberValue(record.widgetCount))),
    compatibleHostIDs: stringList(record.compatibleHostIDs),
    currentVersions: copyVersions(record.currentVersions),
  };
}

export function safeExternalURL(value: unknown): string | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}

export function safePreviewURL(_preview: Pick<WidgetPreview, "path"> | undefined): undefined {
  return undefined;
}

export function toHostViewModels(hosts: readonly Host[]): readonly HostViewModel[] {
  return hosts.map(mapHost).filter((host) => host.id);
}

export function toCatalogViewModel(page: CatalogPage<CatalogProductSummary>, hosts: readonly Host[], hostDataAvailable = hosts.length > 0): CatalogViewModel {
  return {
    page: page.page,
    pageSize: page.pageSize,
    total: page.total,
    items: page.items.map(mapCard),
    hosts: toHostViewModels(hosts),
    hostDataAvailable,
  };
}

export function toProductViewModel(detail: CatalogProductDetail, hosts: readonly Host[], selectedHostID?: string, hostDataAvailable = hosts.length > 0): ProductViewModel {
  const record = detail as unknown as Record<string, unknown>;
  const card = mapCard(detail);
  const hostModels = toHostViewModels(hosts);
  const selectedHost = selectedHostID ? hostModels.find((host) => host.id === selectedHostID) : undefined;
  const components = Array.isArray(record.components) ? record.components.map(mapComponent) : [];
  const compatibleHostIDs = card.compatibleHostIDs;
  const selectedHostCompatible = selectedHostID
    ? compatibleHostIDs.includes(selectedHostID) && components.some((component) => component.hostID === selectedHostID)
    : undefined;
  const links: SafeLinkViewModel[] = [];
  const sourceRepositoryURL = safeExternalURL(record.sourceRepositoryURL);
  const licenseURL = safeExternalURL(record.licenseURL);
  const supportURL = safeExternalURL(record.supportURL);
  const privacyPolicyURL = safeExternalURL(record.privacyPolicyURL);
  if (sourceRepositoryURL) links.push({ label: "Source repository", href: sourceRepositoryURL });
  if (licenseURL) links.push({ label: `${stringValue(record.licenseIdentifier, "License")} license`, href: licenseURL });
  if (supportURL) links.push({ label: "Support", href: supportURL });
  if (privacyPolicyURL) links.push({ label: "Privacy policy", href: privacyPolicyURL });
  const alternativeHosts = hostModels.filter((host) => compatibleHostIDs.includes(host.id) && host.id !== selectedHostID);
  return {
    ...card,
    publisherID: stringValue(record.publisherID),
    screenshots: Array.isArray(record.screenshots) ? record.screenshots.map((preview) => mapPreview(preview, `${card.name} screenshot`)) : [],
    components,
    links,
    ...(selectedHostID ? { selectedHostID } : {}),
    ...(selectedHost ? { selectedHostName: selectedHost.displayName } : {}),
    selectedHostKnown: Boolean(selectedHostID && selectedHost),
    ...(selectedHostID ? { selectedHostCompatible } : {}),
    hosts: hostModels,
    alternativeHosts,
    hostDataAvailable,
  };
}

export type CatalogViewState =
  | { kind: "loading"; route: CatalogURLState }
  | { kind: "ready"; route: CatalogURLState; model: CatalogViewModel }
  | { kind: "empty"; route: CatalogURLState; model: CatalogViewModel }
  | { kind: "no-hosts"; route: CatalogURLState; model: CatalogViewModel }
  | { kind: "api-error"; route: CatalogURLState; endpoint: APIEndpoint; message: string }
  | { kind: "offline"; route: CatalogURLState; message: string };

export type ProductViewState =
  | { kind: "loading"; route: Extract<WebRoute, { kind: "product" }> }
  | { kind: "ready"; route: Extract<WebRoute, { kind: "product" }>; model: ProductViewModel }
  | { kind: "no-hosts"; route: Extract<WebRoute, { kind: "product" }>; model: ProductViewModel }
  | { kind: "not-found"; route: Extract<WebRoute, { kind: "product" }> }
  | { kind: "api-error"; route: Extract<WebRoute, { kind: "product" }>; endpoint: APIEndpoint; message: string }
  | { kind: "offline"; route: Extract<WebRoute, { kind: "product" }>; message: string };



function hostLabel(hosts: readonly HostViewModel[], hostID: string): string {
  return hosts.find((host) => host.id === hostID)?.displayName ?? hostID;
}

function appLogoGlyph(value: string): string {
  return value.trim().slice(0, 2).toUpperCase() || "•";
}

function renderAppLogo(value: string, size: "small" | "large" = "large"): string {
  return `<span class="app-logo app-logo--${size}" aria-hidden="true">${escapeHTML(appLogoGlyph(value))}</span>`;
}

function defaultCatalogState(text = "", hostIDs: readonly string[] = []): CatalogURLState {
  return { text, hostIDs, page: DEFAULT_PAGE, pageSize: DEFAULT_PAGE_SIZE, tab: "discover", category: "all" };
}

function catalogContext(route: WebRoute): CatalogURLState {
  if (route.kind === "catalog") return route.state;
  if (route.kind === "product") return defaultCatalogState(route.returnText, route.returnHostIDs);
  return defaultCatalogState();
}

function renderHostPicker(hosts: readonly HostViewModel[], selectedHostIDs: readonly string[], disabled: boolean): string {
  const options: readonly Pick<HostViewModel, "id" | "displayName" | "icon">[] = [{ id: "", displayName: "All apps", icon: "◎" }, ...hosts];
  return `<div class="host-picker" role="group" aria-label="Choose marketplace apps">${options.map((host) => {
    const selected = host.id ? selectedHostIDs.includes(host.id) : selectedHostIDs.length === 0;
    const filter = host.id || "all";
    const accessibleName = host.id ? `Select ${host.displayName}` : "Show products for all apps";
    return `<button class="host-picker__option${selected ? " host-picker__option--selected" : ""}" type="button" data-host-filter="${escapeHTML(filter)}" aria-label="${escapeHTML(accessibleName)}" aria-pressed="${selected}" data-liquid="button"${disabled ? " disabled" : ""}><span class="host-picker__logo">${renderAppLogo(host.icon, "small")}</span></button>`;
  }).join("")}</div>`;
}

function renderSearchField(route: CatalogURLState, id: string, label: string, compact = false): string {
  return `<div class="search-field${compact ? " search-field--compact" : ""}"><label for="${escapeHTML(id)}">${escapeHTML(label)}</label><input id="${escapeHTML(id)}" name="q" type="search" value="${escapeHTML(route.text)}" autocomplete="off" placeholder="Search products, widgets, or publishers" /><svg class="search-field__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 5 5" /></svg></div>`;
}

function navStateForTab(route: CatalogURLState, tab: MarketplaceTab): CatalogURLState {
  return {
    ...route,
    tab,
    category: tab === "categories" ? parseMarketplaceCategory(route.category) : "all",
    page: DEFAULT_PAGE,
    pageSize: DEFAULT_PAGE_SIZE,
  };
}

function renderNavigation(route: WebRoute, account: TestAccount | undefined): string {
  const base = catalogContext(route);
  const activeTab = route.kind === "catalog" ? parseMarketplaceTab(route.state.tab) : "discover";
  const updates = updateCount(account);
  return `<nav class="marketplace-rail__nav" aria-label="Marketplace sections"><p class="rail-section-label">Browse</p><ul>${MARKETPLACE_TABS.map((tab) => renderRailLink({
    label: tabLabel(tab),
    href: catalogURL(navStateForTab(base, tab)),
    glyph: tab,
    family: TAB_TILE_FAMILY[tab],
    selected: tab === activeTab,
    attributes: `data-app-route data-marketplace-tab="${tab}"`,
    badge: tab === "updates" && updates > 0 ? { text: String(updates), label: `${updates} update${updates === 1 ? "" : "s"}` } : undefined,
  })).join("")}</ul></nav>`;
}

function renderRailLibrary(route: CatalogURLState, account: TestAccount | undefined, notice?: MarketplaceAppActionNotice): string {
  const apps = libraryOf(account);
  if (apps.length === 0) return "";
  const detailHostID = route.hostIDs.length === 1 ? route.hostIDs[0] : undefined;
  return `<section class="rail-library" aria-labelledby="rail-library-title"><div class="rail-library__heading"><span class="rail-section-label" id="rail-library-title">Your apps</span><span class="rail-library__count">${escapeHTML(apps.length)}</span></div><div class="rail-library__viewport" aria-label="Installed app library">${apps.map((app) => {
    const detailURL = productURL(app.productID, detailHostID, route.text, route.hostIDs);
    const activeNotice = notice?.productID === app.productID ? `<p class="rail-library__notice" role="status">${escapeHTML(notice.message)}</p>` : "";
    return `<article class="rail-library__row" data-library-product-id="${escapeHTML(app.productID)}"><div class="rail-library__identity">${renderTile({ text: appLogoGlyph(app.icon) }, "graphite")}<div class="rail-library__copy"><a class="rail-library__open" href="${escapeHTML(detailURL)}" data-app-route><strong>${escapeHTML(app.name)}</strong><span>Installed v${escapeHTML(app.installedVersion)}</span></a>${app.updateAvailable ? `<span class="rail-library__update">Update available · v${escapeHTML(app.latestVersion)}</span>` : ""}</div></div><div class="rail-library__actions"><a class="rail-library__details" href="${escapeHTML(detailURL)}" data-app-route>Open</a><button class="rail-library__action rail-library__action--manage" type="button" data-action="preview-app-manage" data-product-id="${escapeHTML(app.productID)}" aria-label="Manage ${escapeHTML(app.name)} (preview)" title="Manage preview" data-liquid="button"><span aria-hidden="true">⋯</span></button><button class="rail-library__action rail-library__action--remove" type="button" data-action="preview-app-remove" data-product-id="${escapeHTML(app.productID)}" aria-label="Uninstall ${escapeHTML(app.name)} (preview)" title="Uninstall preview" data-liquid="button"><span aria-hidden="true">−</span></button></div>${activeNotice}</article>`;
  }).join("")}</div></section>`;
}

function renderRail(route: WebRoute, options: MarketplaceRenderOptions): string {
  const context = catalogContext(route);
  return renderRailShell({
    brandHref: "/catalog",
    search: `<form class="rail-search" id="catalog-search" data-search-form>${renderSearchField(context, "catalog-query", "Search the marketplace", true)}<button type="submit" class="rail-search__submit" aria-label="Search marketplace"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m21 21-4.3-4.3m2.3-5.2a7.5 7.5 0 1 1-15 0Z" /></svg></button></form>`,
    navigation: renderNavigation(route, options.account),
    library: renderRailLibrary(context, options.account, options.previewAppNotice),
    footer: renderAccountCard(options.account),
    layout: options.rail ?? DEFAULT_RAIL_LAYOUT,
    announcement: options.railAnnouncement,
  });
}
function renderEditorialPlacementLink(placement: (typeof EDITORIAL_PLACEMENTS)[number], route: CatalogURLState): string {
  const href = placement.productID ? productURL(placement.productID, route.hostIDs.length === 1 ? route.hostIDs[0] : undefined, route.text, route.hostIDs) : catalogURL({ ...route, tab: "categories", category: "all" });
  return `<a class="editorial-action" href="${escapeHTML(href)}" data-app-route>${escapeHTML(placement.actionLabel)}<span aria-hidden="true">↗</span></a>`;
}

function renderEditorialHero(route: CatalogURLState): string {
  const placement = EDITORIAL_PLACEMENTS[0]!;
  return `<section class="editorial-hero editorial-hero--${placement.tone}" aria-labelledby="hero-title"><div class="editorial-hero__texture" aria-hidden="true"><span class="hero-orbit hero-orbit--one"></span><span class="hero-orbit hero-orbit--two"></span><span class="hero-glyph">${renderAppLogo("focus", "large")}</span></div><div class="editorial-copy"><span class="eyebrow">${escapeHTML(placement.eyebrow)}</span><h2 id="hero-title">${escapeHTML(placement.title)}</h2><p>${escapeHTML(placement.body)}</p>${renderEditorialPlacementLink(placement, route)}</div></section>`;
}

function renderEditorialCard(placement: (typeof EDITORIAL_PLACEMENTS)[number], route: CatalogURLState): string {
  return `<article class="editorial-card editorial-card--${placement.tone}"><div class="editorial-card__mark" aria-hidden="true">${placement.productID ? renderAppLogo(placement.productID === "product.weather-window" ? "weather" : "focus", "small") : "✦"}</div><div><span class="eyebrow">${escapeHTML(placement.eyebrow)}</span><h3>${escapeHTML(placement.title)}</h3><p>${escapeHTML(placement.body)}</p>${renderEditorialPlacementLink(placement, route)}</div></article>`;
}

function categoryGlyph(category: MarketplaceCategory): string {
  switch (category) {
  case "all":
    return "✦";
  case "work":
    return "W";
  case "play":
    return "P";
  case "create":
    return "C";
  case "develop":
    return "D";
  }
}

function categoryDescription(category: MarketplaceCategory): string {
  switch (category) {
  case "all":
    return "The full collection, together.";
  case "work":
    return "Focus, planning, and daily rhythm.";
  case "play":
    return "Small moments of play and pause.";
  case "create":
    return "Tools for making things visible.";
  case "develop":
    return "Build, test, and tinker with intent.";
  }
}

function renderCategoryControls(route: CatalogURLState): string {
  const category = parseMarketplaceCategory(route.category);
  const cards = MARKETPLACE_CATEGORIES.map((value) => {
    const selected = value === category;
    return `<button class="ag-panel category-card category-card--showcase category-card--${escapeHTML(value)}${selected ? " ag-panel--active category-card--selected" : ""}" type="button" data-category="${escapeHTML(value)}" data-accordion-panel aria-pressed="${selected}" aria-current="${selected ? "true" : "false"}" aria-label="${escapeHTML(`${categoryLabel(value)}. ${categoryDescription(value)}`)}"><span class="ag-panel__frame"><span class="ag-panel__media ag-panel__media--${escapeHTML(value)}"><span class="ag-panel__image" aria-hidden="true"><span class="ag-panel__orb"></span><span class="ag-panel__glyph">${categoryGlyph(value)}</span></span></span><span class="ag-panel__overlay" aria-hidden="true"></span></span><span class="ag-panel__label" aria-hidden="true"><span class="ag-panel__bar"></span><span class="ag-panel__text">${escapeHTML(categoryLabel(value))}</span></span><span class="sr-only">${escapeHTML(categoryDescription(value))}</span></button>`;
  }).join("");
  return `<section class="category-section category-showcase" aria-labelledby="category-title"><div class="section-heading"><div><span class="eyebrow">Explore by intent</span><h2 id="category-title">Browse by category</h2></div><p>Move across the collection, then choose a category to filter the catalog.</p></div><div class="accordion-gallery${category === "all" ? " accordion-gallery--all" : ""}" data-accordion-gallery data-active-category="${escapeHTML(category)}" role="group" aria-labelledby="category-title">${cards}</div></section>`;
}

function renderDiscoverSearch(route: CatalogURLState, model: CatalogViewModel): string {
  return `<section class="discover-search" aria-labelledby="search-title"><div class="section-heading"><div><h2 id="search-title">Find something that fits</h2></div></div><form id="discover-search" class="discover-search__form" data-search-form><div class="discover-search__query">${renderSearchField(route, "discover-query", "Search products, widgets, or publishers")}</div><div class="discover-search__hosts"><span class="field-label">Filter by host app</span>${renderHostPicker(model.hosts, route.hostIDs, !model.hostDataAvailable || model.hosts.length === 0)}</div><div class="discover-search__actions"><button class="btn btn--small" type="submit" data-liquid="button">Search</button><button class="button button--quiet" type="button" data-action="reset" data-liquid="button">Reset</button></div></form></section>`;
}

function renderCardVersion(item: CatalogCardViewModel): string {
  const versions = [...new Set(Object.values(item.currentVersions).filter((version) => version.trim() !== ""))];
  return versions.length === 0 ? "Version pending" : `v${versions[0]}`;
}

function renderCardCompatibility(item: CatalogCardViewModel, route: CatalogURLState, hostDataAvailable: boolean): string {
  if (!hostDataAvailable) return `<span class="card-meta card-meta--warning"><span class="status-dot status-dot--warning" aria-hidden="true"></span>Compatibility pending</span>`;
  if (route.hostIDs.length > 0) {
    const compatibleCount = route.hostIDs.filter((hostID) => item.compatibleHostIDs.includes(hostID)).length;
    const selectedCount = route.hostIDs.length;
    const allCompatible = compatibleCount === selectedCount;
    const text = allCompatible ? "Compatible with selection" : compatibleCount > 0 ? `${compatibleCount} of ${selectedCount} selected hosts` : "Not available for selection";
    const status = allCompatible ? "success" : "warning";
    return `<span class="card-meta card-meta--${status}"><span class="status-dot status-dot--${status}" aria-hidden="true"></span>${escapeHTML(text)}</span>`;
  }
  const hostCount = item.compatibleHostIDs.length;
  return `<span class="card-meta card-meta--${hostCount > 0 ? "success" : "warning"}"><span class="status-dot status-dot--${hostCount > 0 ? "success" : "warning"}" aria-hidden="true"></span>${escapeHTML(hostCount > 0 ? `${hostCount} compatible host${hostCount === 1 ? "" : "s"}` : "Compatibility pending")}</span>`;
}

function renderRating(item: CatalogCardViewModel): string {
  const rating = productPresentation(item.productID).rating;
  return `<div class="rating-row" aria-label="${escapeHTML(`${rating.score} out of 5 stars from ${rating.reviewCount} reviews`)}"><span class="rating-stars" aria-hidden="true">★★★★★</span><strong>${escapeHTML(rating.score.toFixed(1))}</strong><span class="rating-count">(${escapeHTML(rating.reviewCount)})</span></div>`;
}

function renderCardScreenshotGallery(item: CatalogCardViewModel): string {
  const screenshots = productPresentation(item.productID).screenshots;
  return `<div class="card-preview-grid" role="group" aria-label="${escapeHTML(item.name)} screenshots">${screenshots.map((screenshot) => `<div class="card-preview-tile" role="img" data-screenshot-slot="${escapeHTML(screenshot.id)}" aria-label="${escapeHTML(`${item.name} ${screenshot.label}`)}"><span aria-hidden="true">⌁</span></div>`).join("")}</div>`;
}

function collectProductWidgets(model: ProductViewModel): readonly WidgetViewModel[] {
  const widgets: WidgetViewModel[] = [];
  const seenWidgetIDs = new Set<string>();
  for (const component of model.components) {
    for (const widget of component.widgets) {
      if (seenWidgetIDs.has(widget.id)) continue;
      seenWidgetIDs.add(widget.id);
      widgets.push(widget);
    }
  }
  return widgets;
}

const BRIDGE_PLACEHOLDER_SIZES = [
  { id: "compact", label: "Compact" },
  { id: "square", label: "Square" },
  { id: "wide", label: "Wide" },
  { id: "tall", label: "Tall" },
  { id: "large", label: "Large" },
  { id: "banner", label: "Banner" },
] as const;
function renderBridgePreviewGallery(model: ProductViewModel): string {
  const hostIDs = [...new Set(model.components.map((component) => component.hostID.trim()).filter(Boolean))].sort((left, right) => hostLabel(model.hosts, left).localeCompare(hostLabel(model.hosts, right)));
  const heading = `<div class="bridge-showcase__heading"><h2 id="bridge-showcase-title">Bridges</h2></div>`;
  if (hostIDs.length === 0) {
    return `<section class="bridge-showcase" aria-labelledby="bridge-showcase-title">${heading}<p class="bridge-showcase__empty">No bridges yet.</p></section>`;
  }
  const sections = hostIDs.map((hostID, hostIndex) => {
    const hostName = hostLabel(model.hosts, hostID);
    const headingID = `bridge-host-${hostID.replace(/[^a-zA-Z0-9_-]/g, "-")}-${hostIndex}`;
    const placeholders = BRIDGE_PLACEHOLDER_SIZES.map((size) => `<figure class="bridge-placeholder bridge-placeholder--${size.id}" data-bridge-placeholder data-tilted-card data-bridge-size="${size.id}" role="listitem" tabindex="0" aria-label="${escapeHTML(`${hostName} ${size.label} bridge`)}"><span class="bridge-placeholder__surface" aria-hidden="true"><span class="bridge-placeholder__mark"></span></span></figure>`).join("");
    return `<section class="bridge-host-section" aria-labelledby="${headingID}"><h3 id="${headingID}">${escapeHTML(hostName)}</h3><div class="bridge-placeholder-gallery" data-bridge-gallery data-host-id="${escapeHTML(hostID)}" role="list" tabindex="0" aria-label="${escapeHTML(`${hostName} bridges`)}">${placeholders}</div></section>`;
  }).join("");
  return `<section class="bridge-showcase" aria-labelledby="bridge-showcase-title">${heading}<div class="bridge-host-sections">${sections}</div></section>`;
}



function renderAccessChip(access: ProductAccess): string {
  const prefix = access === "free" ? "" : '<span class="sr-only">Needs </span>';
  return `<span class="access-chip access-chip--${access}" title="${escapeHTML(accessLabel(access))}">${prefix}${escapeHTML(accessChip(access))}</span>`;
}

function renderProductInstallAction(item: CatalogCardViewModel, options: MarketplaceRenderOptions): string {
  const installed = libraryItem(options.account, item.productID);
  if (installed) {
    const update = installed.updateAvailable ? `<span class="card-installed__update">Update available · v${escapeHTML(installed.latestVersion)}</span>` : "";
    return `<div class="product-card__get"><span class="card-installed"><span class="card-installed__check" aria-hidden="true">✓</span>Installed · v${escapeHTML(installed.installedVersion)}</span>${update}</div>`;
  }
  const noteID = `install-note-${item.productID.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  const notice = options.previewNotice?.productID === item.productID ? options.previewNotice : undefined;
  const note = notice ? `<span id="${escapeHTML(noteID)}" class="card-handoff-note" role="status">${escapeHTML(notice.message)}</span>` : "";
  const describedBy = note ? ` aria-describedby="${escapeHTML(noteID)}"` : "";
  return `<div class="product-card__get"><button class="card-action card-action--secondary" type="button" data-action="preview-install" data-product-id="${escapeHTML(item.productID)}"${describedBy} data-liquid="button">Install</button>${note}</div>`;
}

function renderProductCard(item: CatalogCardViewModel, route: CatalogURLState, options: MarketplaceRenderOptions): string {
  const detailHostID = route.hostIDs.length === 1 ? route.hostIDs[0] : undefined;
  return `<article class="product-card" data-product-id="${escapeHTML(item.productID)}"><div class="product-card__header"><div class="product-card__identity-row">${renderAppLogo(item.icon)}<div class="product-card__identity"><h3>${escapeHTML(item.name)}</h3>${renderAccessChip(productPresentation(item.productID).access)}</div></div></div><div class="product-card__description-row"><p>${escapeHTML(item.shortDescription)}</p>${renderRating(item)}</div><div class="product-card__actions"><a class="btn btn--small" href="${escapeHTML(productURL(item.productID, detailHostID, route.text, route.hostIDs))}" data-app-route data-liquid="button">View</a>${renderProductInstallAction(item, options)}</div>${renderCardScreenshotGallery(item)}</article>`;
}

const MARKETPLACE_CATEGORY_TAGS = new Set<string>(MARKETPLACE_CATEGORIES.filter((category) => category !== "all"));

function declaredCategories(item: Pick<CatalogCardViewModel, "productID" | "tags">): readonly string[] {
  const fromTags = item.tags.filter((tag) => MARKETPLACE_CATEGORY_TAGS.has(tag));
  return fromTags.length > 0 ? fromTags : productPresentation(item.productID).categories;
}

function filterItems(items: readonly CatalogCardViewModel[], category: MarketplaceCategory): readonly CatalogCardViewModel[] {
  if (category === "all") return items;
  return items.filter((item) => declaredCategories(item).includes(category));
}

function filterItemsForTab(items: readonly CatalogCardViewModel[], tab: MarketplaceTab): readonly CatalogCardViewModel[] {
  switch (tab) {
  case "work":
  case "play":
  case "create":
  case "develop":
    return filterItems(items, tab);
  case "discover":
  case "categories":
  case "updates":
    return items;
  }
}

function renderEmptyState(route: CatalogURLState, title = "No matching products", detail = "Try a broader search or choose another category. Public product metadata is the only source used here."): string {
  return `<section class="empty-state" aria-labelledby="empty-title"><div class="empty-state__mark" aria-hidden="true">∅</div><span class="eyebrow">Keep exploring</span><h2 id="empty-title">${escapeHTML(title)}</h2><p>${escapeHTML(detail)}</p><p class="empty-state__context">Current search: <strong>${escapeHTML(route.text || "All public products")}</strong></p><div class="empty-state__actions"><button class="btn btn--small" type="button" data-action="reset-category" data-liquid="button">Reset category</button><button class="button button--quiet" type="button" data-action="reset" data-liquid="button">Discover all apps</button></div></section>`;
}

function renderProductResults(route: CatalogURLState, model: CatalogViewModel, heading: string, items: readonly CatalogCardViewModel[], options: MarketplaceRenderOptions, emptyTitle: string, emptyDetail: string): string {
  if (items.length === 0) return renderEmptyState(route, emptyTitle, emptyDetail);
  return `<section class="results-section" aria-labelledby="results-title"><div class="section-heading results-heading"><div><span class="eyebrow">${escapeHTML(heading)}</span><h2 id="results-title">${escapeHTML(String(items.length))} public app${items.length === 1 ? "" : "s"}</h2></div><p aria-live="polite">Page ${escapeHTML(String(model.page))} · ${escapeHTML(String(model.total))} total result${model.total === 1 ? "" : "s"}</p></div><div class="product-grid">${items.map((item) => renderProductCard(item, route, options)).join("")}</div></section>`;
}

function renderProductSection(route: CatalogURLState, model: CatalogViewModel, heading: string, category: MarketplaceCategory, options: MarketplaceRenderOptions): string {
  const items = filterItems(model.items, category);
  return renderProductResults(
    route,
    model,
    heading,
    items,
    options,
    category === "all" ? "No matching products" : `Nothing in ${categoryLabel(category)} yet`,
    category === "all" ? "Try a broader search or choose another category. Public product metadata is the only source used here." : `There are no public catalog results in ${categoryLabel(category)} for this search.`,
  );
}

function renderProductTabSection(route: CatalogURLState, model: CatalogViewModel, tab: MarketplaceTab, options: MarketplaceRenderOptions): string {
  const items = filterItemsForTab(model.items, tab);
  const label = tabLabel(tab);
  return renderProductResults(route, model, `${label} apps`, items, options, `Nothing in ${label} yet`, `There are no public catalog results in ${label} for this search.`);
}

function renderDiscover(route: CatalogURLState, model: CatalogViewModel, options: MarketplaceRenderOptions): string {
  const supportPlacements = EDITORIAL_PLACEMENTS.slice(1);
  return `<div class="catalog-discover"><section class="page-intro"><span class="eyebrow">Tosh Marketplace</span><h1>Discover</h1></section>${renderEditorialHero(route)}<section class="editorial-support" aria-label="Marketplace recommendations">${supportPlacements.map((placement) => renderEditorialCard(placement, route)).join("")}</section>${renderCategoryControls(route)}${renderDiscoverSearch(route, model)}${renderProductSection(route, model, parseMarketplaceCategory(route.category) === "all" ? "Recommended for you" : `${categoryLabel(parseMarketplaceCategory(route.category))} picks`, parseMarketplaceCategory(route.category), options)}</div>`;
}

function renderTabSurface(route: CatalogURLState, model: CatalogViewModel, options: MarketplaceRenderOptions): string {
  const tab = parseMarketplaceTab(route.tab);
  switch (tab) {
  case "discover":
    return renderDiscover(route, model, options);
  case "work":
  case "play":
  case "create":
  case "develop":
    return renderProductTabSection(route, model, tab, options);
  case "categories":
    return renderCategories(route, model, options);
  case "updates":
    return renderUpdates(route, model, options);
  }
}

function renderUpdateRow(update: (typeof MARKETPLACE_UPDATES)[number], model: CatalogViewModel, route: CatalogURLState): string {
  const card = model.items.find((item) => item.productID === update.productID);
  const label = card ? { name: card.name, icon: card.icon } : productLabel(update.productID);
  const href = `${productURL(update.productID, route.hostIDs.length === 1 ? route.hostIDs[0] : undefined, route.text, route.hostIDs)}#updates`;
  return `<article class="update-row"><div class="update-row__identity">${renderAppLogo(label.icon, "small")}<div><h3>${escapeHTML(label.name)}</h3><p>${escapeHTML(update.releaseNote)}</p></div></div><div class="update-row__version"><strong>v${escapeHTML(update.version)}</strong><span>${escapeHTML(update.publishedLabel)}</span></div><a class="card-action card-action--quiet" href="${escapeHTML(href)}" data-app-route data-liquid="button">Review update</a></article>`;
}

function renderAccountUpdateRow(app: LibraryItem, model: CatalogViewModel, route: CatalogURLState): string {
  const card = model.items.find((item) => item.productID === app.productID);
  const note = MARKETPLACE_UPDATES.find((update) => update.productID === app.productID && update.version === app.latestVersion)?.releaseNote ?? "A newer release is available.";
  const href = `${productURL(app.productID, route.hostIDs.length === 1 ? route.hostIDs[0] : undefined, route.text, route.hostIDs)}#updates`;
  return `<article class="update-row update-row--account" data-library-update="${escapeHTML(app.productID)}"><div class="update-row__identity">${renderAppLogo(card?.icon ?? app.icon, "small")}<div><h3>${escapeHTML(card?.name ?? app.name)}</h3><p>${escapeHTML(note)}</p></div></div><div class="update-row__version"><strong>v${escapeHTML(app.installedVersion)} → v${escapeHTML(app.latestVersion)}</strong><span>Installed → latest</span></div><a class="card-action card-action--quiet" href="${escapeHTML(href)}" data-app-route data-liquid="button">Review update</a></article>`;
}

function renderInstalledRow(app: LibraryItem, model: CatalogViewModel, route: CatalogURLState): string {
  const card = model.items.find((item) => item.productID === app.productID);
  const hostSummary = card && card.compatibleHostIDs.length > 0 ? `${card.compatibleHostIDs.length} compatible host${card.compatibleHostIDs.length === 1 ? "" : "s"}` : "Compatibility pending";
  return `<article class="installed-row"><div class="update-row__identity">${renderAppLogo(card?.icon ?? app.icon, "small")}<div><h3>${escapeHTML(card?.name ?? app.name)}</h3><p>${escapeHTML(hostSummary)}</p></div></div><div class="installed-row__versions"><span>Installed <strong>v${escapeHTML(app.installedVersion)}</strong></span><span>Latest <strong>v${escapeHTML(app.latestVersion)}</strong></span></div><a class="card-action card-action--quiet" href="${escapeHTML(productURL(app.productID, route.hostIDs.length === 1 ? route.hostIDs[0] : undefined, route.text, route.hostIDs))}" data-app-route data-liquid="button">Open details</a></article>`;
}

function renderUpdates(route: CatalogURLState, model: CatalogViewModel, options: MarketplaceRenderOptions): string {
  const account = options.account;
  const pending = availableUpdates(account);
  const countBadge = account && pending.length > 0 ? `<span class="count-badge" aria-label="${pending.length} update${pending.length === 1 ? "" : "s"} available">${escapeHTML(pending.length)}</span>` : "";
  const forYou = account ? `<section class="updates-panel updates-panel--account" aria-labelledby="updates-for-you-title"><div class="section-heading"><div><span class="eyebrow">${escapeHTML(pending.length)} available</span><h2 id="updates-for-you-title">Updates for ${escapeHTML(account.displayName)}</h2></div><p>Installed version to latest version. Preview only; nothing is downloaded.</p></div>${pending.length > 0 ? `<div class="update-list">${pending.map((app) => renderAccountUpdateRow(app, model, route)).join("")}</div>` : `<p class="muted-copy">Every installed app is up to date.</p>`}</section>` : "";
  const library = account ? `<div class="installed-list">${libraryOf(account).map((app) => renderInstalledRow(app, model, route)).join("")}</div>` : `<div class="signed-out-library"><span class="signed-out-library__mark" aria-hidden="true">＋</span><div><h3>Sign in to see your apps and updates</h3><p>Public catalog results stay separate from your personal library.</p></div><button class="btn btn--small" type="button" data-action="open-account-chooser" data-liquid="button" aria-haspopup="dialog">Sign in</button></div>`;
  return `<div class="catalog-updates"><section class="page-intro"><span class="eyebrow">Your marketplace</span><div class="title-with-count"><h1>Updates</h1>${countBadge}</div><p>Review what is new in the public catalog. Updates here are presentation fixtures, not installation outcomes.</p></section>${forYou}<section class="updates-panel" aria-labelledby="updates-feed-title"><div class="section-heading"><div><span class="eyebrow">${escapeHTML(MARKETPLACE_UPDATES.length)} releases</span><h2 id="updates-feed-title">Public release feed</h2></div><p>Release notes stay public and readable.</p></div><div class="update-list">${MARKETPLACE_UPDATES.map((update) => renderUpdateRow(update, model, route)).join("")}</div></section><section class="updates-panel" aria-labelledby="installed-title"><div class="section-heading"><div><span class="eyebrow">Library</span><h2 id="installed-title">Installed apps</h2></div><p>${account ? `Local preview library for ${escapeHTML(account.displayName)}.` : "Local preview of a signed-in library."}</p></div>${library}</section></div>`;
}

function renderCategories(route: CatalogURLState, model: CatalogViewModel, options: MarketplaceRenderOptions): string {
  const category = parseMarketplaceCategory(route.category);
  return `<div class="catalog-categories"><section class="page-intro"><span class="eyebrow">Browse the collection</span><h1>Categories</h1><p>Start with an intent, then move through the same public app catalog.</p></section>${renderCategoryControls(route)}${renderProductSection(route, model, category === "all" ? "All categories" : `${categoryLabel(category)} apps`, category, options)}</div>`;
}

function renderCatalogError(state: Extract<CatalogViewState, { kind: "api-error" | "offline" }>): string {
  const title = state.kind === "offline" ? "Public metadata is unavailable offline" : "The public catalog needs another try";
  return `<section class="message-state message-state--${state.kind}" role="alert" aria-live="assertive"><div class="message-state__mark" aria-hidden="true">${state.kind === "offline" ? "⌁" : "!"}</div><span class="eyebrow">${escapeHTML(state.route.text || "Marketplace")}</span><h2>${title}</h2><p>${escapeHTML(state.message)}</p><button class="btn btn--small" type="button" data-action="retry" data-liquid="button">Retry</button></section>`;
}

export type MarketplaceAppPreviewAction = "manage" | "uninstall";

export interface MarketplaceAppActionNotice {
  productID: string;
  action: MarketplaceAppPreviewAction;
  message: string;
}

 
export interface MarketplaceRenderOptions {
  account?: TestAccount;
  rail?: RailLayout;
  railAnnouncement?: string;
  accountChooserOpen?: boolean;
  reviewComposerOpen?: boolean;
  reviewRating?: number;
  reviewText?: string;
  reviewSubmitted?: boolean;
  previewNotice?: { productID: string; message: string };
  previewAppNotice?: MarketplaceAppActionNotice;
}

function renderApp(content: string, options: MarketplaceRenderOptions, modifier = ""): string {
  const open = options.accountChooserOpen === true;
  return `<div class="marketplace-app${modifier}"${open ? " inert" : ""}>${content}</div>${open ? renderAccountChooser(options.account) : ""}`;
}

export function renderCatalogState(state: CatalogViewState, options: MarketplaceRenderOptions = {}): string {
  const route = state.route;
  const rail = renderRail({ kind: "catalog", state: route }, options);
  if (state.kind === "loading") {
    return renderApp(`${rail}<div class="marketplace-workspace"><main class="marketplace-page catalog-page" data-state="loading"><div class="page-width"><div class="page-intro"><span class="eyebrow">Tosh Marketplace</span><h1>Discover</h1><p>Loading public apps and editorial picks.</p></div><div class="skeleton-editorial" aria-busy="true" aria-label="Loading marketplace"><span></span><span></span><span></span></div><div class="skeleton-grid" aria-hidden="true"><div class="skeleton-card"></div><div class="skeleton-card"></div><div class="skeleton-card"></div></div></div></main></div>`, options);
  }
  const model = "model" in state ? state.model : { page: 1, pageSize: DEFAULT_PAGE_SIZE, total: 0, items: [], hosts: [], hostDataAvailable: false };
  const content = state.kind === "api-error" || state.kind === "offline" ? renderCatalogError(state) : renderTabSurface(route, model, options);
  const hostNotice = state.kind === "no-hosts" ? `<aside class="notice notice--warning" role="status"><strong>Host compatibility needs attention.</strong><span>No active host metadata is available, so products are shown without a universal compatibility claim.</span></aside>` : "";
  return renderApp(`${rail}<div class="marketplace-workspace"><main class="marketplace-page catalog-page" data-state="${escapeHTML(state.kind)}" data-active-tab="${escapeHTML(parseMarketplaceTab(route.tab))}"><div class="page-width">${hostNotice}${content}</div></main></div>`, options);
}



function renderCapability(capability: CapabilityViewModel): string {
  const dataClasses = capability.dataClasses.length > 0 ? `<span class="capability-data">Data: ${escapeHTML(capability.dataClasses.join(", "))}</span>` : "";
  return `<li class="capability-item"><div class="capability-item__top"><strong>${escapeHTML(capability.title)}</strong><span class="risk-chip risk-chip--${escapeHTML(capability.risk)}">${escapeHTML(capability.risk)} risk</span></div><p>${escapeHTML(capability.explanation)}</p>${dataClasses}</li>`;
}





function renderDetailTabs(route: Extract<WebRoute, { kind: "product" }>): string {
  const current = parseProductDetailTab(route.detailTab ? `#${route.detailTab}` : "#overview");
  const labels: Readonly<Record<ProductDetailTab, string>> = { overview: "Overview", ratings: "Ratings & Reviews", updates: "What's New", privacy: "Privacy & Permissions" };
  return `<div class="detail-switch-row"><fieldset class="segmented detail-switch" data-segmented data-liquid="bar"><legend>Product details</legend>${PRODUCT_DETAIL_TABS.map((tab) => `<input type="radio" name="detail-tab" id="detail-tab-${tab}" value="${tab}" data-detail-tab="${tab}"${current === tab ? " checked" : ""}><label for="detail-tab-${tab}">${escapeHTML(labels[tab])}</label>`).join("")}<span class="segmented__thumb" data-segment-thumb aria-hidden="true"></span></fieldset></div>`;
}

function renderDetailStats(model: ProductViewModel): string {
  const presentation = productPresentation(model.productID);
  const rating = presentation.rating;
  const latestRelease = model.components.map((component) => component.release).sort((left, right) => right.version.localeCompare(left.version, undefined, { numeric: true }))[0];
  const widgets = collectProductWidgets(model);
  const category = declaredCategories(model)[0] ?? "work";
  const stats = [
    { label: "RATINGS", value: rating.score.toFixed(1), detail: `${rating.reviewCount} public ratings` },
    { label: "CATEGORY", value: categoryLabel(category as MarketplaceCategory), detail: model.tags.slice(0, 2).join(" · ") || "Public catalog" },
    { label: "DEVELOPER", value: model.publisherName, detail: "Public publisher" },
    { label: "WIDGETS", value: String(widgets.length), detail: "Published previews" },
    { label: "RELEASE", value: latestRelease?.version ? `v${latestRelease.version}` : "Pending", detail: latestRelease?.releaseNotes || "Public release" },
    { label: "HOSTS", value: String(model.compatibleHostIDs.length), detail: "Compatible hosts" },
  ];
  return `<section class="detail-stats" aria-label="Public app information">${stats.map((stat) => `<div class="detail-stat"><span class="detail-stat__label">${escapeHTML(stat.label)}</span><strong>${escapeHTML(stat.value)}</strong><span class="detail-stat__detail">${escapeHTML(stat.detail)}</span></div>`).join("")}</section>`;
}

function renderDetailHeader(model: ProductViewModel, route: Extract<WebRoute, { kind: "product" }>, options: MarketplaceRenderOptions): string {
  const access = productPresentation(model.productID).access;
  const installed = libraryItem(options.account, model.productID);
  const notice = options.previewNotice?.productID === model.productID ? options.previewNotice : undefined;
  const note = notice ? `<span class="detail-get-note" role="status">${escapeHTML(notice.message)}</span>` : "";
  const category = declaredCategories(model)[0] ?? "work";
  const get = installed
    ? `<span class="detail-hero__installed"><span aria-hidden="true">✓</span>Installed · v${escapeHTML(installed.installedVersion)}</span>${installed.updateAvailable ? `<span class="detail-hero__update">Update available · v${escapeHTML(installed.latestVersion)}</span>` : ""}`
    : `<button class="btn" type="button" data-action="preview-install" data-product-id="${escapeHTML(model.productID)}" data-liquid="button">Install</button>${note}`;
  return `<section class="detail-hero detail-hero--${escapeHTML(model.icon)}" aria-labelledby="product-title"><div class="detail-hero__identity"><div class="detail-hero__icon detail-hero__icon--${escapeHTML(model.icon)}">${renderAppLogo(model.icon, "large")}</div><div class="detail-hero__copy"><span class="detail-hero__eyebrow">For ${escapeHTML(categoryLabel(category as MarketplaceCategory))}</span><h1 id="product-title">${escapeHTML(model.name)}</h1><p>${escapeHTML(model.shortDescription)}</p><span class="detail-hero__publisher">By ${escapeHTML(model.publisherName)}</span><span class="detail-hero__compat">${escapeHTML(COMPATIBILITY_LINE)}</span><div class="detail-hero__actions"><span class="detail-hero__availability">${access === "free" ? "" : renderAccessChip(access)}${escapeHTML(accessLabel(access))} <span aria-hidden="true">·</span> Public metadata</span><button class="detail-hero__share" type="button" data-action="share-product" data-product-id="${escapeHTML(model.productID)}" aria-label="Share ${escapeHTML(model.name)}" data-liquid="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m0 0-4 4m4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg><span>Share</span></button>${get}</div></div></div></section>${renderDetailStats(model)}${renderDetailTabs(route)}`;
}

function renderOverview(model: ProductViewModel): string {
  return `<div class="detail-overview">${renderBridgePreviewGallery(model)}</div>`;
}

function renderReviewComposer(options: MarketplaceRenderOptions): string {
  const open = options.reviewComposerOpen === true;
  const rating = Math.min(5, Math.max(1, Math.trunc(options.reviewRating ?? 5)));
  const text = options.reviewText ?? "";
  if (!options.account) {
    return `<div class="review-composer review-composer--${open ? "open" : "closed"}"><p>Sign in to rate. Your account state is only a local preview in this browser.</p><button class="btn btn--small" type="button" data-action="open-account-chooser" data-liquid="button" aria-haspopup="dialog">Sign in to rate</button></div>`;
  }
  return `<form class="review-composer review-composer--${open ? "open" : "closed"}" id="review-composer" data-review-composer><div class="review-composer__heading"><div><span class="eyebrow">Preview composer</span><h3>Share a thought</h3></div><span class="preview-only-chip">Not saved</span></div><fieldset><legend>Choose a rating</legend><div class="review-stars">${[1, 2, 3, 4, 5].map((value) => `<button type="button" class="review-star${value <= rating ? " review-star--selected" : ""}" data-review-rating="${value}" aria-label="${value} star${value === 1 ? "" : "s"}" aria-pressed="${value === rating}">★</button>`).join("")}</div></fieldset><label for="review-text">Review text</label><textarea id="review-text" data-review-text rows="4" placeholder="What worked for you?">${escapeHTML(text)}</textarea><button class="btn btn--small" type="submit" data-action="submit-review" data-liquid="button">Submit preview</button><p class="preview-only-note">Preview only — this review will not persist or call an endpoint.</p>${options.reviewSubmitted ? `<p class="review-submitted" role="status">Preview only — your review was not saved.</p>` : ""}</form>`;
}

function renderRatings(model: ProductViewModel, options: MarketplaceRenderOptions): string {
  const presentation = productPresentation(model.productID);
  const rating = presentation.rating;
  const stars = [5, 4, 3, 2, 1] as const;
  return `<div class="detail-ratings"><section class="rating-summary" aria-labelledby="rating-summary-title"><div class="rating-summary__score"><strong>${escapeHTML(rating.score.toFixed(1))}</strong><span class="rating-stars" aria-hidden="true">★★★★★</span><span>${escapeHTML(rating.reviewCount)} ratings</span></div><div class="rating-distribution" id="rating-summary-title">${stars.map((star) => `<div class="rating-bar"><span>${star}</span><div class="rating-bar__track"><span style="width:${Math.round((rating.distribution[star] / rating.reviewCount) * 100)}%"></span></div><span>${escapeHTML(rating.distribution[star])}</span></div>`).join("")}</div></section><section class="review-list" aria-labelledby="review-list-title"><div class="section-heading"><div><span class="eyebrow">Public excerpts</span><h2 id="review-list-title">What people notice</h2></div><button class="button button--quiet" type="button" data-action="review-toggle" data-liquid="button">Write a review</button></div><p class="review-gate">${options.account ? "Signed-in preview enabled." : "Sign in to rate; reviews are not collected in this preview."}</p><div class="review-excerpts">${presentation.reviews.slice(0, 2).map((review) => `<article class="review-excerpt"><div class="review-excerpt__stars" aria-hidden="true">★★★★★</div><h3>${escapeHTML(review.title)}</h3><p>${escapeHTML(review.body)}</p><span>${escapeHTML(review.author)}</span></article>`).join("")}</div>${renderReviewComposer(options)}</section></div>`;
}

function renderWhatsNew(model: ProductViewModel): string {
  const rows = MARKETPLACE_UPDATES.filter((update) => update.productID === model.productID);
  const latest = model.components.map((component) => component.release).sort((a, b) => b.version.localeCompare(a.version))[0];
  return `<div class="detail-whats-new"><section class="release-highlight"><span class="eyebrow">Current release</span><h2>Version ${escapeHTML(latest?.version || rows[0]?.version || "pending")}</h2><p>${escapeHTML(latest?.releaseNotes || rows[0]?.releaseNote || "No release notes were published.")}</p></section><section class="release-list" aria-labelledby="release-list-title"><span class="eyebrow">Recent updates</span><h2 id="release-list-title">What's changed</h2>${rows.length > 0 ? `<ul>${rows.map((row) => `<li><div><strong>v${escapeHTML(row.version)}</strong><p>${escapeHTML(row.releaseNote)}</p></div><span>${escapeHTML(row.publishedLabel)}</span></li>`).join("")}</ul>` : `<p class="muted-copy">No local update rows are available for this product.</p>`}</section></div>`;
}

function renderPrivacy(model: ProductViewModel): string {
  const capabilities = model.components.flatMap((component) => component.capabilities);
  return `<div class="detail-privacy"><section class="privacy-intro"><span class="eyebrow">Privacy & permissions</span><h2>Declared access, plainly stated.</h2><p>These declarations come from the public catalog projection. No private runtime values or installation details are exposed here.</p></section><section class="privacy-capabilities" aria-labelledby="privacy-list-title"><h2 id="privacy-list-title">Permissions</h2>${capabilities.length > 0 ? `<ul class="capability-list">${capabilities.map(renderCapability).join("")}</ul>` : `<p class="muted-copy">No capability declarations were published.</p>`}</section></div>`;
}

function renderProductBody(model: ProductViewModel, route: Extract<WebRoute, { kind: "product" }>, options: MarketplaceRenderOptions): string {
  const tab = parseProductDetailTab(route.detailTab ? `#${route.detailTab}` : "#overview");
  const content = tab === "ratings" ? renderRatings(model, options) : tab === "updates" ? renderWhatsNew(model) : tab === "privacy" ? renderPrivacy(model) : renderOverview(model);
  return `<div class="detail-body" data-detail-tab-content="${escapeHTML(tab)}">${content}</div>`;
}

function renderProductError(state: Extract<ProductViewState, { kind: "api-error" | "offline" }>): string {
  const title = state.kind === "offline" ? "Public metadata is unavailable offline" : "This product needs another try";
  return `<section class="message-state message-state--${state.kind}" role="alert" aria-live="assertive"><div class="message-state__mark" aria-hidden="true">${state.kind === "offline" ? "⌁" : "!"}</div><span class="eyebrow">${escapeHTML(state.route.returnText || "Product")}</span><h2>${title}</h2><p>${escapeHTML(state.message)}</p><button class="btn btn--small" type="button" data-action="retry" data-liquid="button">Retry</button></section>`;
}

export function renderProductState(state: ProductViewState, options: MarketplaceRenderOptions = {}): string {
  const route = state.route;
  const backURL = catalogURL(defaultCatalogState(route.returnText, route.returnHostIDs));
  const rail = renderRail(route, options);
  const back = `<a class="back-link" href="${escapeHTML(backURL)}" data-app-route>← Back to catalog</a>`;
  if (state.kind === "loading") {
    return renderApp(`${rail}<div class="marketplace-workspace"><main class="marketplace-page product-page" data-state="loading"><div class="page-width">${back}<div class="detail-skeleton" aria-busy="true" aria-label="Loading product"><div class="skeleton-detail-preview"></div><div class="skeleton-detail-copy"></div></div></div></main></div>`, options, " marketplace-app--product");
  }
  if (state.kind === "not-found") {
    return renderApp(`${rail}<div class="marketplace-workspace"><main class="marketplace-page product-page" data-state="not-found"><div class="page-width">${back}<section class="message-state"><div class="message-state__mark" aria-hidden="true">?</div><span class="eyebrow">Product</span><h1>Product unavailable</h1><p>This product is no longer available in the public catalog.</p><a class="btn btn--small" href="${escapeHTML(backURL)}" data-app-route data-liquid="button">Return to catalog</a></section></div></main></div>`, options, " marketplace-app--product");
  }
  if (state.kind === "api-error" || state.kind === "offline") {
    return renderApp(`${rail}<div class="marketplace-workspace"><main class="marketplace-page product-page" data-state="${escapeHTML(state.kind)}"><div class="page-width">${back}${renderProductError(state)}</div></main></div>`, options, " marketplace-app--product");
  }
  const noHostsNotice = state.kind === "no-hosts" ? `<aside class="notice notice--warning" role="status"><strong>Host compatibility needs attention.</strong><span>Active host metadata is unavailable, so no universal compatibility claim is made.</span></aside>` : "";
  return renderApp(`${rail}<div class="marketplace-workspace"><main class="marketplace-page product-page" data-state="${escapeHTML(state.kind)}"><div class="page-width">${back}${noHostsNotice}<div class="product-detail"><div class="product-detail__header">${renderDetailHeader(state.model, route, options)}</div>${renderProductBody(state.model, route, options)}</div></div></main></div>`, options, " marketplace-app--product");
}

function renderUnknownRoute(options: MarketplaceRenderOptions): string {
  const route: WebRoute = { kind: "catalog", state: defaultCatalogState() };
  return renderApp(`${renderRail(route, options)}<div class="marketplace-workspace"><main class="marketplace-page product-page" data-state="not-found"><div class="page-width"><section class="message-state"><div class="message-state__mark" aria-hidden="true">?</div><span class="eyebrow">Marketplace</span><h1>Page not found</h1><p>This public marketplace route does not exist.</p><a class="btn btn--small" href="/catalog" data-app-route data-liquid="button">Return to catalog</a></section></div></main></div>`, options);
}

function isOfflineError(error: unknown): error is MarketplaceAPIError {
  return error instanceof MarketplaceAPIError && error.status === undefined;
}

function hasCatalogModel(state: CatalogViewState | ProductViewState): state is Extract<CatalogViewState, { model: CatalogViewModel }> {
  return "model" in state && !(("kind" in state.route) && state.route.kind === "product");
}

function hasProductModel(state: CatalogViewState | ProductViewState): state is Extract<ProductViewState, { model: ProductViewModel }> {
  return "model" in state && "kind" in state.route && state.route.kind === "product";
}

export interface MarketplaceApp {
  retry(): Promise<void>;
  dispose(): void;
}

export interface MarketplaceAppOptions {
  fetcher?: FetchLike;
  window?: Window;
}

function activateAccordionPanel(panel: HTMLElement): void {
  const gallery = panel.closest<HTMLElement>("[data-accordion-gallery]");
  if (!gallery) return;
  gallery.dataset.activeCategory = panel.dataset.category ?? "";
  gallery.querySelectorAll<HTMLElement>("[data-accordion-panel]").forEach((candidate) => {
    const active = candidate === panel;
    candidate.classList.toggle("ag-panel--active", active);
    candidate.classList.toggle("category-card--selected", active);
    candidate.setAttribute("aria-pressed", String(active));
    candidate.setAttribute("aria-current", String(active));
  });
}
function resetTiltedCard(card: HTMLElement): void {
  card.classList.remove("is-tilted");
  card.style.setProperty("--tilt-x", "0deg");
  card.style.setProperty("--tilt-y", "0deg");
  card.style.setProperty("--tilt-scale", "1");
}

function updateTiltedCard(card: HTMLElement, event: PointerEvent): void {
  const rect = card.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0 || event.pointerType === "touch") return;
  const offsetX = event.clientX - rect.left - rect.width / 2;
  const offsetY = event.clientY - rect.top - rect.height / 2;
  const rotateX = (offsetY / (rect.height / 2)) * -10;
  const rotateY = (offsetX / (rect.width / 2)) * 10;
  card.classList.add("is-tilted");
  card.style.setProperty("--tilt-x", `${rotateX.toFixed(2)}deg`);
  card.style.setProperty("--tilt-y", `${rotateY.toFixed(2)}deg`);
  card.style.setProperty("--tilt-scale", "1.035");
}

function focusTiltedCard(card: HTMLElement): void {
  card.classList.add("is-tilted");
  card.style.setProperty("--tilt-x", "0deg");
  card.style.setProperty("--tilt-y", "0deg");
  card.style.setProperty("--tilt-scale", "1.02");
}


export function mountMarketplaceApp(root: HTMLElement, options: MarketplaceAppOptions = {}): MarketplaceApp {
  const browserWindow = options.window ?? globalThis.window;
  if (!browserWindow) throw new Error("A browser window is required to mount the marketplace app.");
  const api = new MarketplaceAPI(options.fetcher ?? browserWindow.fetch.bind(browserWindow));
  let disposed = false;
  let requestID = 0;
  let currentViewState: CatalogViewState | ProductViewState | undefined;
  let unknownRoute = false;
  let previewNotice: { productID: string; message: string } | undefined;
  let previewAppNotice: MarketplaceAppActionNotice | undefined;
  let reviewComposerOpen = false;
  let reviewRating = 5;
  let reviewText = "";
  let reviewSubmitted = false;

  const renderOptions = (): MarketplaceRenderOptions => {
    const view = shell.view;
    return { account: view.account, rail: view.rail, railAnnouncement: view.announcement, accountChooserOpen: view.chooserOpen, previewNotice, previewAppNotice, reviewComposerOpen, reviewRating, reviewText, reviewSubmitted };
  };

  const paint = (html: string): void => {
    morphInto(root, html);
    for (const control of root.querySelectorAll(".segmented")) control.dispatchEvent(new CustomEvent("tosh:sync"));
    shell.afterRender();
  };

  const render = (state: CatalogViewState | ProductViewState): void => {
    if (disposed) return;
    currentViewState = state;
    unknownRoute = false;
    const route = state.route;
    paint("kind" in route && route.kind === "product" ? renderProductState(state as ProductViewState, renderOptions()) : renderCatalogState(state as CatalogViewState, renderOptions()));
  };

  const renderCurrent = (): void => {
    if (currentViewState) render(currentViewState);
    else if (unknownRoute && !disposed) paint(renderUnknownRoute(renderOptions()));
  };

  const shell = createShellController({
    root,
    window: browserWindow,
    onChange: (change: ShellChange) => {
      if (change === "account") {
        previewNotice = undefined;
        previewAppNotice = undefined;
      }
      renderCurrent();
    },
  });

  const load = async (): Promise<void> => {
    const token = ++requestID;
    const parsedRoute = parseRoute(new URL(browserWindow.location.href));
    if (parsedRoute.kind === "not-found") {
      currentViewState = undefined;
      unknownRoute = true;
      if (!disposed) paint(renderUnknownRoute(renderOptions()));
      return;
    }
    if (parsedRoute.kind === "catalog") {
      const route = parsedRoute.state;
      render({ kind: "loading", route });
      if (browserWindow.navigator.onLine === false) {
        render({ kind: "offline", route, message: "Public metadata is unavailable offline. Reconnect and retry." });
        return;
      }
      const [hostResult, catalogResult] = await Promise.allSettled([api.listHosts(), api.search(route)]);
      if (disposed || token !== requestID) return;
      if (catalogResult.status === "rejected") {
        if (isOfflineError(catalogResult.reason)) render({ kind: "offline", route, message: "Public metadata is unavailable offline. Reconnect and retry." });
        else if (catalogResult.reason instanceof MarketplaceAPIError) render({ kind: "api-error", route, endpoint: catalogResult.reason.endpoint, message: catalogResult.reason.message });
        else render({ kind: "api-error", route, endpoint: "catalog", message: "The public catalog could not be loaded. Retry to try again." });
        return;
      }
      if (hostResult.status === "rejected" && isOfflineError(hostResult.reason)) {
        render({ kind: "offline", route, message: "Public metadata is unavailable offline. Reconnect and retry." });
        return;
      }
      const hosts = hostResult.status === "fulfilled" ? hostResult.value : [];
      const model = toCatalogViewModel(catalogResult.value, hosts, hostResult.status === "fulfilled" && hosts.length > 0);
      if (model.hosts.length === 0) render({ kind: "no-hosts", route, model });
      else if (model.items.length === 0) render({ kind: "empty", route, model });
      else render({ kind: "ready", route, model });
      return;
    }
    const route = parsedRoute;
    render({ kind: "loading", route });
    if (browserWindow.navigator.onLine === false) {
      render({ kind: "offline", route, message: "Public metadata is unavailable offline. Reconnect and retry." });
      return;
    }
    const [hostResult, productResult] = await Promise.allSettled([api.listHosts(), api.getProduct(route.productID, route.hostID)]);
    if (disposed || token !== requestID) return;
    if (productResult.status === "rejected") {
      if (productResult.reason instanceof MarketplaceAPIError && productResult.reason.status === 404) render({ kind: "not-found", route });
      else if (isOfflineError(productResult.reason)) render({ kind: "offline", route, message: "Public metadata is unavailable offline. Reconnect and retry." });
      else if (productResult.reason instanceof MarketplaceAPIError) render({ kind: "api-error", route, endpoint: productResult.reason.endpoint, message: productResult.reason.message });
      else render({ kind: "api-error", route, endpoint: "product", message: "This product could not be loaded. Retry to try again." });
      return;
    }
    if (hostResult.status === "rejected" && isOfflineError(hostResult.reason)) {
      render({ kind: "offline", route, message: "Public metadata is unavailable offline. Reconnect and retry." });
      return;
    }
    const hosts = hostResult.status === "fulfilled" ? hostResult.value : [];
    const model = toProductViewModel(productResult.value, hosts, route.hostID, hostResult.status === "fulfilled" && hosts.length > 0);
    if (model.hosts.length === 0) render({ kind: "no-hosts", route, model });
    else render({ kind: "ready", route, model });
  };

  const navigate = (href: string): void => {
    const target = new URL(href, browserWindow.location.href);
    if (target.origin !== browserWindow.location.origin) return;
    browserWindow.history.pushState({}, "", `${target.pathname}${target.search}${target.hash}`);
    void load();
  };

  const updateCatalogLocally = (nextRoute: CatalogURLState): void => {
    if (!currentViewState || (currentViewState.kind !== "ready" && currentViewState.kind !== "empty" && currentViewState.kind !== "no-hosts") || ("kind" in currentViewState.route && currentViewState.route.kind === "product")) {
      navigate(catalogURL(nextRoute));
      return;
    }
    browserWindow.history.pushState({}, "", catalogURL(nextRoute));
    const modelState = currentViewState as Extract<CatalogViewState, { model: CatalogViewModel }>;
    if (modelState.model.hosts.length === 0) render({ kind: "no-hosts", route: nextRoute, model: modelState.model } as CatalogViewState);
    else if (modelState.model.items.length === 0) render({ kind: "empty", route: nextRoute, model: modelState.model } as CatalogViewState);
    else render({ kind: "ready", route: nextRoute, model: modelState.model } as CatalogViewState);
  };

  const updateProductTabLocally = (tab: ProductDetailTab): void => {
    const parsed = parseRoute(new URL(browserWindow.location.href));
    if (parsed.kind !== "product" || !currentViewState || (currentViewState.kind !== "ready" && currentViewState.kind !== "no-hosts")) return;
    const nextURL = `${browserWindow.location.pathname}${browserWindow.location.search}#${tab}`;
    browserWindow.history.pushState({}, "", nextURL);
    const productState = currentViewState as Extract<ProductViewState, { model: ProductViewModel }>;
    const route = { ...parsed, detailTab: tab };
    render({ ...productState, route } as ProductViewState);
  };


  const onPointerOver = (event: PointerEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const card = target.closest<HTMLElement>("[data-tilted-card]");
    if (card && (!event.relatedTarget || !(event.relatedTarget instanceof Node) || !card.contains(event.relatedTarget))) updateTiltedCard(card, event);
    const panel = target.closest<HTMLElement>("[data-accordion-panel]");
    if (panel && (!event.relatedTarget || !(event.relatedTarget instanceof Node) || !panel.contains(event.relatedTarget))) activateAccordionPanel(panel);
  };

  const onPointerMove = (event: PointerEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const card = target.closest<HTMLElement>("[data-tilted-card]");
    if (card) updateTiltedCard(card, event);
  };

  const onPointerOut = (event: PointerEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const card = target.closest<HTMLElement>("[data-tilted-card]");
    if (card && (!event.relatedTarget || !(event.relatedTarget instanceof Node) || !card.contains(event.relatedTarget))) resetTiltedCard(card);
  };



  const onFocusIn = (event: FocusEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const card = target.closest<HTMLElement>("[data-tilted-card]");
    if (card) focusTiltedCard(card);
    const panel = target.closest<HTMLElement>("[data-accordion-panel]");
    if (panel) activateAccordionPanel(panel);
  };

  const onFocusOut = (event: FocusEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const card = target.closest<HTMLElement>("[data-tilted-card]");
    if (card && (!event.relatedTarget || !(event.relatedTarget instanceof Node) || !card.contains(event.relatedTarget))) resetTiltedCard(card);
  };


  const onClick = (event: MouseEvent): void => {
    if (shell.click(event)) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const hostFilter = target.closest<HTMLButtonElement>("[data-host-filter]")?.dataset.hostFilter;
    if (hostFilter !== undefined) {
      event.preventDefault();
      const route = parseRoute(new URL(browserWindow.location.href));
      if (route.kind !== "catalog") return;
      const selectedHostIDs = route.state.hostIDs;
      const nextHostIDs = hostFilter === "all" ? [] : selectedHostIDs.includes(hostFilter) ? selectedHostIDs.filter((hostID) => hostID !== hostFilter) : [...selectedHostIDs, hostFilter];
      navigate(catalogURL({ ...route.state, hostIDs: nextHostIDs, page: DEFAULT_PAGE, pageSize: DEFAULT_PAGE_SIZE }));
      return;
    }
    const category = target.closest<HTMLElement>("[data-category]")?.dataset.category;
    if (category !== undefined) {
      event.preventDefault();
      const route = parseRoute(new URL(browserWindow.location.href));
      if (route.kind !== "catalog") return;
      updateCatalogLocally({ ...route.state, category: parseMarketplaceCategory(category), page: DEFAULT_PAGE, pageSize: DEFAULT_PAGE_SIZE });
      return;
    }

    const marketplaceTab = target.closest<HTMLElement>("[data-marketplace-tab]")?.dataset.marketplaceTab;
    if (marketplaceTab !== undefined) {
      event.preventDefault();
      const route = parseRoute(new URL(browserWindow.location.href));
      const tab = parseMarketplaceTab(marketplaceTab);
      if (route.kind === "catalog") updateCatalogLocally(navStateForTab(route.state, tab));
      else navigate(catalogURL(navStateForTab(catalogContext(route), tab)));
      shell.closeMenu();
      return;
    }
    const action = target.closest<HTMLElement>("[data-action]")?.dataset.action;
    if (action === "preview-install") {
      event.preventDefault();
      const productID = target.closest<HTMLElement>("[data-product-id]")?.dataset.productId;
      if (!productID) return;
      const outcome = installPreviewOutcome(shell.view.account, productPresentation(productID).access);
      previewNotice = { productID, message: outcome.message };
      if (outcome.kind === "sign-in") shell.openChooser(target.closest<HTMLElement>("button") ?? undefined);
      else renderCurrent();
      return;
    }
    if (action === "share-product") {
      event.preventDefault();
      const button = target.closest<HTMLButtonElement>("[data-action='share-product']");
      if (!button) return;
      const clipboardWrite = browserWindow.navigator.clipboard?.writeText(browserWindow.location.href);
      if (!clipboardWrite) return;
      void clipboardWrite.then(() => {
        button.textContent = "Copied";
        browserWindow.setTimeout(() => {
          if (button.isConnected) button.textContent = "Share";
        }, 1600);
      });
      return;
    }
    if (action === "preview-app-manage" || action === "preview-app-remove") {
      event.preventDefault();
      const productID = target.closest<HTMLElement>("[data-product-id]")?.dataset.productId;
      const app = productID ? libraryItem(shell.view.account, productID) : undefined;
      if (!app || !productID) return;
      const label = productLabel(productID);
      const previewAction: MarketplaceAppPreviewAction = action === "preview-app-manage" ? "manage" : "uninstall";
      previewAppNotice = {
        productID,
        action: previewAction,
        message: previewAction === "manage"
          ? `Manage preview only — ${label.name} settings stay with the host app.`
          : `Uninstall preview only — no app was removed; the host app owns removal.`,
      };
      renderCurrent();
      return;
    }
    if (action === "review-toggle") {
      event.preventDefault();
      reviewComposerOpen = !reviewComposerOpen;
      reviewSubmitted = false;
      renderCurrent();
      return;
    }
    const reviewRatingValue = target.closest<HTMLElement>("[data-review-rating]")?.dataset.reviewRating;
    if (reviewRatingValue) {
      event.preventDefault();
      reviewRating = clampInteger(Number(reviewRatingValue), 1, 5, 5);
      reviewSubmitted = false;
      renderCurrent();
      return;
    }
    if (action === "reset-category") {
      event.preventDefault();
      const route = parseRoute(new URL(browserWindow.location.href));
      if (route.kind === "catalog") updateCatalogLocally({ ...route.state, category: "all", page: DEFAULT_PAGE, pageSize: DEFAULT_PAGE_SIZE });
      return;
    }
    if (action === "retry") {
      event.preventDefault();
      void load();
      return;
    }
    if (action === "reset") {
      event.preventDefault();
      navigate(catalogURL(defaultCatalogState()));
      return;
    }
    const link = target.closest<HTMLAnchorElement>("a[data-app-route]");
    if (!link) return;
    const href = link.getAttribute("href");
    if (!href || link.target === "_blank") return;
    event.preventDefault();
    navigate(href);
  };

  const onSubmit = (event: SubmitEvent): void => {
    const form = event.target;
    if (form instanceof HTMLFormElement && form.id === "review-composer") {
      event.preventDefault();
      reviewSubmitted = true;
      reviewComposerOpen = true;
      renderCurrent();
      return;
    }
    if (!(form instanceof HTMLFormElement) || !form.matches("[data-search-form]")) return;
    event.preventDefault();
    const query = form.querySelector<HTMLInputElement>("input[name=q]")?.value ?? "";
    const route = parseRoute(new URL(browserWindow.location.href));
    const state = route.kind === "catalog" ? route.state : catalogContext(route);
    navigate(catalogURL({ ...state, text: query, tab: route.kind === "catalog" ? parseMarketplaceTab(state.tab) : "discover", category: route.kind === "catalog" ? parseMarketplaceCategory(state.category) : "all", page: DEFAULT_PAGE, pageSize: DEFAULT_PAGE_SIZE }));
  };

  const onInput = (event: Event): void => {
    const target = event.target;
    if (target instanceof HTMLTextAreaElement && target.matches("[data-review-text]")) reviewText = target.value;
  };

  const onChange = (event: Event): void => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.matches("[data-detail-tab]")) updateProductTabLocally(parseProductDetailTab(`#${target.dataset.detailTab ?? ""}`));
  };

  const onPointerDown = (event: PointerEvent): void => {
    shell.pointerdown(event);
  };

  const onDoubleClick = (event: MouseEvent): void => {
    shell.dblclick(event);
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target;
    if (target instanceof Element) {
      const scrollGallery = target.closest<HTMLElement>("[data-bridge-gallery]");
      if (scrollGallery && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
        event.preventDefault();
        const direction = event.key === "ArrowRight" ? 1 : -1;
        const reducedMotion = typeof browserWindow.matchMedia === "function" && browserWindow.matchMedia("(prefers-reduced-motion: reduce)").matches;
        scrollGallery.scrollTo({
          left: Math.max(0, scrollGallery.scrollLeft + direction * Math.max(220, scrollGallery.clientWidth * 0.78)),
          behavior: reducedMotion ? "auto" : "smooth",
        });
        return;
      }
      const panel = target.closest<HTMLElement>("[data-accordion-panel]");
      if (panel && (event.key === "ArrowRight" || event.key === "ArrowDown" || event.key === "ArrowLeft" || event.key === "ArrowUp")) {
        const gallery = panel.closest<HTMLElement>("[data-accordion-gallery]");
        const panels = gallery ? [...gallery.querySelectorAll<HTMLElement>("[data-accordion-panel]")] : [];
        const currentIndex = panels.indexOf(panel);
        if (currentIndex >= 0 && panels.length > 0) {
          event.preventDefault();
          const direction = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
          const next = panels[(currentIndex + direction + panels.length) % panels.length];
          if (next) {
            activateAccordionPanel(next);
            next.focus();
          }
        }
        return;
      }
    }
  };

  const onPopState = (): void => {
    const parsed = parseRoute(new URL(browserWindow.location.href));
    if (parsed.kind === "product" && currentViewState && (currentViewState.kind === "ready" || currentViewState.kind === "no-hosts") && hasProductModel(currentViewState)) {
      const currentRoute = currentViewState.route;
      if (currentRoute.productID === parsed.productID && currentRoute.hostID === parsed.hostID && currentRoute.returnText === parsed.returnText && currentRoute.returnHostIDs.join("\u0000") === parsed.returnHostIDs.join("\u0000")) {
        const productState = currentViewState as Extract<ProductViewState, { model: ProductViewModel }>;
        render({ ...productState, route: parsed } as ProductViewState);
        return;
      }
    }
    if (parsed.kind === "catalog" && currentViewState && (currentViewState.kind === "ready" || currentViewState.kind === "empty" || currentViewState.kind === "no-hosts") && hasCatalogModel(currentViewState)) {
      const currentRoute = currentViewState.route;
      if (currentRoute.text === parsed.state.text && currentRoute.hostIDs.join("\u0000") === parsed.state.hostIDs.join("\u0000") && currentRoute.page === parsed.state.page && currentRoute.pageSize === parsed.state.pageSize) {
        render({ ...currentViewState, route: parsed.state } as CatalogViewState);
        return;
      }
    }
    void load();
  };


  root.addEventListener("pointerover", onPointerOver);
  root.addEventListener("pointermove", onPointerMove);
  root.addEventListener("pointerout", onPointerOut);
  root.addEventListener("focusout", onFocusOut);
  root.addEventListener("focusin", onFocusIn);
  root.addEventListener("click", onClick);
  root.addEventListener("submit", onSubmit);
  root.addEventListener("input", onInput);
  root.addEventListener("keydown", onKeyDown);
  browserWindow.addEventListener("popstate", onPopState);
  root.addEventListener("change", onChange);
  root.addEventListener("pointerdown", onPointerDown);
  root.addEventListener("dblclick", onDoubleClick);
  void load();

  return {
    retry: load,
    dispose(): void {
      disposed = true;
      requestID += 1;
      root.removeEventListener("click", onClick);
      root.removeEventListener("submit", onSubmit);
      root.removeEventListener("input", onInput);
      root.removeEventListener("keydown", onKeyDown);
      browserWindow.removeEventListener("popstate", onPopState);
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerout", onPointerOut);
      root.removeEventListener("focusout", onFocusOut);
      root.removeEventListener("change", onChange);
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("dblclick", onDoubleClick);
      shell.dispose();
      root.removeEventListener("pointerover", onPointerOver);
      root.removeEventListener("focusin", onFocusIn);
    },
  };
}

function bootstrap(): void {
  const root = document.querySelector<HTMLElement>("#app");
  if (root) mountMarketplaceApp(root);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootstrap, { once: true });
  else bootstrap();
}
