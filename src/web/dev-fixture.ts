import { CatalogService } from "../catalog";
import type {
  CapabilityDeclaration,
  Host,
  HostComponent,
  Product,
  Publisher,
  PublisherProfile,
  Release,
  ReviewReport,
  ToshAccountRecord,
  Widget,
} from "../domain";
import type { MarketplaceAuthorizer, MarketplaceEconomyServices } from "../http";
import { PublishingService, type ReviewProvider } from "../publishing";
import { MemoryArtifactStore, MemoryMarketplaceStore } from "../storage";
import { ToshAccountDomainService, createFixtureIdentityProvider } from "../account";
import { PublisherDashboardService } from "../publisher-dashboard";
import { MemoryEarningsProjectionProvider } from "../earnings-projections";
import { MemoryWithdrawalBoundary } from "../withdrawal-boundary";
import { seedToshCompanyFixture } from "./tosh-company-fixture";

const accountID = "account.field-guide";
const fixtureTermsVersion = "publisher-terms-2026-01";
const fixtureNow = "2026-08-03T00:00:00.000Z";
const publisherID = "publisher.field-guide";
const novaPublisherID = "publisher.nova-test";
const focusProductID = "product.focus-field-guide";
const weatherProductID = "product.weather-window";
const timerProductID = "product.quiet-timer";
const notesProductID = "product.glance-notes";
const notchHostID = "notchintosh";
const clippyHostID = "clippytosh";

const calendarCapability: CapabilityDeclaration = {
  id: "calendar.read",
  title: "Calendar events",
  explanation: "Reads the next event title and time so the widget can show what is coming up.",
  risk: "medium",
  dataClasses: ["calendar metadata"],
};

const networkCapability: CapabilityDeclaration = {
  id: "network.fetch",
  title: "Network requests",
  explanation: "Fetches public forecast data from the configured weather provider.",
  risk: "low",
  dataClasses: ["public provider data"],
};

const notificationCapability: CapabilityDeclaration = {
  id: "notifications.local",
  title: "Local notifications",
  explanation: "Shows a quiet reminder when a focus block ends.",
  risk: "low",
  dataClasses: ["timer metadata"],
};

const noteStorageCapability: CapabilityDeclaration = {
  id: "storage.local",
  title: "Local note storage",
  explanation: "Keeps note text on this device so the widget can show it again.",
  risk: "low",
  dataClasses: ["note text"],
};

function fixtureHost(id: string, displayName: string, icon: string, downloadURL: string): Host {
  return {
    id,
    bundleID: `com.tosh.${id}`,
    displayName,
    icon,
    packageFormat: "notchbridge",
    sdkVersion: { minimum: "1.0.0" },
    platformVersion: { minimum: "14.0.0", maximum: "16.0.0" },
    deepLinkScheme: `${id}://marketplace`,
    downloadURL,
    capabilityCatalogVersion: "1",
    lifecycle: "active",
  };
}

function fixturePublisher(id = publisherID, username = "field-guide", displayName = "Field Guide Studio"): Publisher {
  return {
    id,
    username,
    displayName,
    status: "active",
    contactEmail: "",
    supportURL: `https://${username}.example/support`,
    developerModeEnabled: true,
    termsAcceptedAt: fixtureNow,
    signingKeys: [],
    createdAt: fixtureNow,
    updatedAt: fixtureNow,
  };
}

function fixtureProduct(
  id: string,
  name: string,
  icon: string,
  shortDescription: string,
  supportedHostIDs: readonly string[],
  componentIDs: readonly string[],
  tags: readonly string[],
  ownerID = publisherID,
  slug = "field-guide",
): Product {
  return {
    id,
    publisherID: ownerID,
    name,
    icon,
    shortDescription,
    screenshots: [{ path: "/private/fixture/previews/hero.png", width: 1200, height: 760, contentType: "image/png" }],
    supportedHostIDs,
    componentIDs,
    sourceRepositoryURL: `https://github.com/tosh-company/public-${slug}`,
    licenseIdentifier: "MIT",
    licenseURL: "https://spdx.org/licenses/MIT.html",
    supportURL: `https://${slug}.example/support`,
    privacyPolicyURL: `https://${slug}.example/privacy`,
    tags,
    publicationStatus: "published",
    createdAt: fixtureNow,
    updatedAt: fixtureNow,
  };
}

function fixtureComponent(
  id: string,
  productID: string,
  hostID: string,
  bridgeID: string,
  widgetIDs: readonly string[],
  capabilities: readonly CapabilityDeclaration[],
): HostComponent {
  return {
    id,
    productID,
    hostID,
    packageFormat: "notchbridge",
    bridgeID,
    minimumHostVersion: "1.0.0",
    minimumSDKVersion: "1.0.0",
    supportedPlatform: { minimum: "14.0.0", maximum: "16.0.0" },
    widgetIDs,
    capabilities,
    releaseChannel: "stable",
  };
}

function fixtureWidget(id: string, componentID: string, name: string, icon: string, description: string, sizes: readonly string[], states: readonly string[]): Widget {
  return {
    id,
    componentID,
    name,
    icon,
    description,
    previewImages: [{ path: "/private/fixture/packages/widget-preview.webp", width: 640, height: 400, contentType: "image/webp" }],
    supportedSizes: sizes,
    layoutDescription: "Declarative public preview metadata.",
    states,
    settingsSchema: [],
    actions: [],
    capabilityIDs: [],
    portIDs: [],
    available: true,
  };
}

function fixtureRelease(id: string, componentID: string, hostID: string, version: string, notes: string): Release {
  return {
    id,
    componentID,
    version,
    releaseNotes: notes,
    artifact: {
      digest: "a".repeat(64),
      objectKey: `fixture/private/${id}`,
      sizeBytes: 2048,
      contentType: "application/vnd.tosh.notchbridge",
      fileCount: 2,
      binaryName: `${id}.bridge`,
      binaryDigest: "b".repeat(64),
      immutable: true,
    },
    signature: {
      algorithm: "Ed25519",
      keyID: "fixture-key",
      publicKey: "fixture-public-key",
      signature: "fixture-signature",
      verified: true,
      verifiedAt: fixtureNow,
    },
    compatibility: {
      hostID,
      packageFormat: "notchbridge",
      hostVersion: { minimum: "1.0.0" },
      sdkVersion: { minimum: "1.0.0" },
      platformVersion: { minimum: "14.0.0", maximum: "16.0.0" },
    },
    capabilityDiff: [],
    reviewStatus: "passed",
    status: "published",
    publishedAt: fixtureNow,
    createdAt: fixtureNow,
    updatedAt: fixtureNow,
  };
}

function fixtureReviewer(reviewerID: string): ReviewProvider {
  return {
    reviewerID,
    modelID: `${reviewerID}-model`,
    promptVersion: "fixture-policy-1",
    async review(): Promise<Omit<ReviewReport, "reviewerID" | "modelID" | "promptVersion" | "createdAt">> {
      return {
        usefulnessScore: 90,
        integrationScore: 90,
        qualityScore: 90,
        originalityScore: 90,
        capabilityRisk: "low",
        flags: [],
        explanation: "Fixture review.",
        recommendedDecision: "approve",
        confidence: 0.95,
      };
    },
  };
}

export interface MarketplaceWebFixture {
  store: MemoryMarketplaceStore;
  artifacts: MemoryArtifactStore;
  catalog: CatalogService;
  publishing: PublishingService;
  authorizer: MarketplaceAuthorizer;
  economy: MarketplaceEconomyServices;
  accountToken: string;
}

export async function createMarketplaceWebFixture(): Promise<MarketplaceWebFixture> {
  const store = new MemoryMarketplaceStore();
  const artifacts = new MemoryArtifactStore();
  await store.savePublisher(fixturePublisher());
  await store.savePublisher(fixturePublisher(novaPublisherID, "nova-test", "Nova Test Studio"));
  await store.saveHost(fixtureHost(notchHostID, "NotchinTosh", "notch", "https://tosh.example/notchintosh"));
  await store.saveHost(fixtureHost(clippyHostID, "Clippytosh", "clippy", "https://tosh.example/clippytosh"));
  await store.saveProduct(fixtureProduct(focusProductID, "Focus Field Guide", "focus", "One calm note for what matters next.", [notchHostID, clippyHostID], ["component.focus.notch", "component.focus.clippy"], ["focus", "productivity", "daily"]));
  await store.saveProduct(fixtureProduct(weatherProductID, "Weather Window", "weather", "A quick forecast for the launch bar.", [notchHostID, clippyHostID], ["component.weather.notch", "component.weather.clippy"], ["weather", "planning"]));
  await store.saveProduct(fixtureProduct(timerProductID, "Quiet Timer", "timer", "A calm countdown for focused blocks.", [notchHostID, clippyHostID], ["component.timer.notch", "component.timer.clippy"], ["timer", "blocks", "calm"], novaPublisherID, "nova-test"));
  await store.saveProduct(fixtureProduct(notesProductID, "Glance Notes", "notes", "A scratch note that stays one glance away.", [notchHostID, clippyHostID], ["component.notes.notch", "component.notes.clippy"], ["notes", "capture", "scratch"], novaPublisherID, "nova-test"));
  await store.saveComponent(fixtureComponent("component.focus.notch", focusProductID, notchHostID, "com.tosh.focus.notch", ["widget.focus.next"], [calendarCapability]));
  await store.saveComponent(fixtureComponent("component.focus.clippy", focusProductID, clippyHostID, "com.tosh.focus.clippy", ["widget.focus.next", "widget.focus.note"], [calendarCapability]));
  await store.saveComponent(fixtureComponent("component.weather.notch", weatherProductID, notchHostID, "com.tosh.weather.notch", ["widget.weather.today"], [networkCapability]));
  await store.saveComponent(fixtureComponent("component.weather.clippy", weatherProductID, clippyHostID, "com.tosh.weather.clippy", ["widget.weather.today", "widget.weather.week"], [networkCapability]));
  await store.saveComponent(fixtureComponent("component.timer.notch", timerProductID, notchHostID, "com.tosh.timer.notch", ["widget.timer.block"], [notificationCapability]));
  await store.saveComponent(fixtureComponent("component.timer.clippy", timerProductID, clippyHostID, "com.tosh.timer.clippy", ["widget.timer.block", "widget.timer.break"], [notificationCapability]));
  await store.saveComponent(fixtureComponent("component.notes.notch", notesProductID, notchHostID, "com.tosh.notes.notch", ["widget.notes.glance"], [noteStorageCapability]));
  await store.saveComponent(fixtureComponent("component.notes.clippy", notesProductID, clippyHostID, "com.tosh.notes.clippy", ["widget.notes.glance", "widget.notes.pad"], [noteStorageCapability]));
  await store.saveWidget(fixtureWidget("widget.focus.next", "component.focus.notch", "Next up", "next", "Shows the next calendar event without opening the host app.", ["compact", "wide"], ["loading", "ready", "empty", "offline"]));
  await store.saveWidget(fixtureWidget("widget.focus.note", "component.focus.clippy", "Daily note", "note", "Keeps one short intention visible in the launch bar.", ["compact"], ["ready", "empty", "permissionDenied"]));
  await store.saveWidget(fixtureWidget("widget.weather.today", "component.weather.clippy", "Today", "sun", "Shows a public forecast summary and temperature range.", ["compact", "wide"], ["loading", "ready", "error", "offline"]));
  await store.saveWidget(fixtureWidget("widget.weather.week", "component.weather.clippy", "This week", "calendar", "Shows the week ahead so planning stays visible beside the launch bar.", ["compact", "wide"], ["ready", "error", "offline"]));
  await store.saveWidget(fixtureWidget("widget.timer.block", "component.timer.notch", "Focus block", "timer", "Counts down one focused block without opening the host app.", ["compact", "wide"], ["ready", "running", "paused", "done"]));
  await store.saveWidget(fixtureWidget("widget.timer.break", "component.timer.clippy", "Short break", "break", "Marks a short break between focused blocks.", ["compact"], ["ready", "running", "done"]));
  await store.saveWidget(fixtureWidget("widget.notes.glance", "component.notes.notch", "Glance note", "note", "Keeps one scratch note visible at a glance.", ["compact", "wide"], ["ready", "empty", "offline"]));
  await store.saveWidget(fixtureWidget("widget.notes.pad", "component.notes.clippy", "Scratch pad", "pad", "Opens a small scratch pad for a quick thought.", ["compact"], ["ready", "empty"]));
  await store.saveRelease(fixtureRelease("release.focus.notch.1", "component.focus.notch", notchHostID, "1.2.0", "Clearer empty state."));
  await store.saveRelease(fixtureRelease("release.focus.clippy.1", "component.focus.clippy", clippyHostID, "1.2.0", "Keeps the daily note visible."));
  await store.saveRelease(fixtureRelease("release.weather.notch.1", "component.weather.notch", notchHostID, "2.0.1", "Better offline fallback."));
  await store.saveRelease(fixtureRelease("release.weather.clippy.1", "component.weather.clippy", clippyHostID, "2.0.1", "Better offline fallback."));
  await store.saveRelease(fixtureRelease("release.timer.notch.1", "component.timer.notch", notchHostID, "1.0.3", "Softer end-of-block cue."));
  await store.saveRelease(fixtureRelease("release.timer.clippy.1", "component.timer.clippy", clippyHostID, "1.0.3", "Softer end-of-block cue."));
  await store.saveRelease(fixtureRelease("release.notes.notch.1", "component.notes.notch", notchHostID, "0.9.2", "Keeps the last note in view."));
  await store.saveRelease(fixtureRelease("release.notes.clippy.1", "component.notes.clippy", clippyHostID, "0.9.2", "Keeps the last note in view."));
  await seedToshCompanyFixture(store);
  const publishing = new PublishingService(store, artifacts, [fixtureReviewer("fixture-reviewer-a"), fixtureReviewer("fixture-reviewer-b")]);
  const catalog = new CatalogService(store);
  const authorizer: MarketplaceAuthorizer = {
    async authorize(): Promise<{ authorized: false; status: 401; message: string }> {
      return { authorized: false, status: 401, message: "Publisher authorization is required." };
    },
  };
  const fixtureIdentity = { accountID, publisherID };
  const fixtureAuth = createFixtureIdentityProvider(fixtureIdentity);
  const fixtureAccount: ToshAccountRecord = {
    id: accountID,
    displayName: "Field Guide Studio",
    lifecycle: "signed-in",
    developerStatus: "enabled",
    providerKind: "tosh",
    providerSubjectReference: "tosh-subject:fixture",
    providerAvailability: "available",
    publisherID,
    selfDeclaredCountry: "US",
    preferredPayoutCurrency: "USD",
    createdAt: fixtureNow,
    updatedAt: fixtureNow,
  };
  const fixtureProfile: PublisherProfile = {
    id: `publisher-profile:${publisherID}`,
    publisherID,
    accountID,
    namespace: "field-guide",
    displayName: "Field Guide Studio",
    supportContact: "support@field-guide.example",
    supportURL: "https://field-guide.example/support",
    sourceRepositoryURL: "https://github.com/tosh-company/public-field-guide",
    licenseIdentifier: "MIT",
    licenseURL: "https://spdx.org/licenses/MIT.html",
    privacyPolicyURL: "https://field-guide.example/privacy",
    termsVersion: fixtureTermsVersion,
    termsAcceptedAt: fixtureNow,
    signingEnrollmentState: "enrolled",
    signingEnrollmentReference: "fixture-signing-enrollment",
    selfDeclaredCountry: "US",
    preferredPayoutCurrency: "USD",
    createdAt: fixtureNow,
    updatedAt: fixtureNow,
  };
  await store.saveAccount(fixtureAccount);
  await store.savePublisherProfile(fixtureProfile);
  await store.reservePublisherNamespace("field-guide", { id: "namespace:field-guide", namespace: "field-guide", publisherID, accountID, reservedAt: fixtureNow });
  const accounts = new ToshAccountDomainService(store, fixtureAuth.identityProvider, () => new Date(fixtureNow));
  const earnings = new MemoryEarningsProjectionProvider();
  const withdrawals = new MemoryWithdrawalBoundary(store, () => new Date(fixtureNow));
  const dashboard = new PublisherDashboardService(store, accounts, earnings, withdrawals);
  const economy: MarketplaceEconomyServices = { identityProvider: fixtureAuth.identityProvider, accounts, dashboard };
  return { store, artifacts, catalog, publishing, authorizer, economy, accountToken: fixtureAuth.token };
}
