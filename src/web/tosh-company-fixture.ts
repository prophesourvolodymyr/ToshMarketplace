import { readFileSync } from "node:fs";

import type {
  ArtifactRecord,
  CapabilityDeclaration,
  HostComponent,
  Product,
  Publisher,
  PublisherSigningKey,
  Release,
  Widget,
  WidgetPreview,
} from "../domain";
import type { MarketplaceStore } from "../storage";

export const TOSH_COMPANY_PUBLISHER_ID = "publisher.tosh-company";
export const TOSH_COMPANY_HOST_ID = "notchintosh";
export const TOSH_COMPANY_RELEASE_VERSION = "1.0.0";

const fixtureNow = "2026-08-03T00:00:00.000Z";
const productsURL = new URL("./tosh-company-products.json", import.meta.url);

interface ToshCompanyScreenshot extends WidgetPreview {
  source: string;
}

interface ToshCompanyWidget {
  id: string;
  title: string;
  sizes: readonly string[];
  style: string;
}

type ToshCompanyCapability = CapabilityDeclaration;
type ToshCompanyArtifact = ArtifactRecord;

export type ToshCompanyCategory = "work" | "play" | "create" | "develop";

interface ToshCompanyProduct {
  productID: string;
  bridgeDirectory: string;
  title: string;
  tagline: string;
  description: string;
  icon: string;
  category: string;
  marketplaceCategories: readonly ToshCompanyCategory[];
  capabilities: readonly ToshCompanyCapability[];
  tags: readonly string[];
  widgets: readonly ToshCompanyWidget[];
  screenshots: readonly ToshCompanyScreenshot[];
  component: { id: string; bridgeID: string };
  release: {
    id: string;
    version: string;
    releaseNotes: string;
    artifact: ToshCompanyArtifact;
  };
}

export interface ToshCompanyProductsFile {
  publisher: { id: string; username: string; displayName: string };
  products: readonly ToshCompanyProduct[];
  warnings: readonly string[];
}

export function loadToshCompanyProducts(): ToshCompanyProductsFile {
  const parsed: unknown = JSON.parse(readFileSync(productsURL, "utf8"));
  if (!parsed || typeof parsed !== "object" || !("products" in parsed) || !Array.isArray(parsed.products)) {
    throw new Error("Tosh Company products are invalid. Run bun run sync:tosh.");
  }
  return parsed as ToshCompanyProductsFile;
}

export const TOSH_COMPANY_PRODUCTS = loadToshCompanyProducts();

const signingKey: PublisherSigningKey = {
  keyID: "tosh-company-release-key",
  algorithm: "Ed25519",
  publicKey: "tosh-company-public-key",
  createdAt: fixtureNow,
};

function publisherFor(file: ToshCompanyProductsFile): Publisher {
  return {
    id: TOSH_COMPANY_PUBLISHER_ID,
    username: file.publisher.username || "tosh-company",
    displayName: file.publisher.displayName || "Tosh Company",
    status: "active",
    contactEmail: "",
    supportURL: "https://tosh.company/support",
    developerModeEnabled: true,
    termsAcceptedAt: fixtureNow,
    signingKeys: [signingKey],
    createdAt: fixtureNow,
    updatedAt: fixtureNow,
  };
}

function screenshotsFor(entry: ToshCompanyProduct): readonly WidgetPreview[] {
  return entry.screenshots.map(({ path, width, height, contentType }) => ({ path, width, height, contentType }));
}

function productFor(entry: ToshCompanyProduct): Product {
  return {
    id: entry.productID,
    publisherID: TOSH_COMPANY_PUBLISHER_ID,
    name: entry.title,
    icon: entry.icon || "tosh",
    shortDescription: entry.tagline,
    screenshots: screenshotsFor(entry),
    supportedHostIDs: [TOSH_COMPANY_HOST_ID],
    componentIDs: [entry.component.id],
    licenseIdentifier: "MIT",
    licenseURL: "https://spdx.org/licenses/MIT.html",
    supportURL: "https://tosh.company/support",
    privacyPolicyURL: "https://tosh.company/privacy",
    tags: entry.tags,
    publicationStatus: "published",
    createdAt: fixtureNow,
    updatedAt: fixtureNow,
  };
}

function componentFor(entry: ToshCompanyProduct): HostComponent {
  return {
    id: entry.component.id,
    productID: entry.productID,
    hostID: TOSH_COMPANY_HOST_ID,
    packageFormat: "notchbridge",
    bridgeID: entry.component.bridgeID,
    artifactDigest: entry.release.artifact.digest,
    minimumHostVersion: "1.0.0",
    minimumSDKVersion: "1.0.0",
    supportedPlatform: { minimum: "14.0.0", maximum: "16.0.0" },
    widgetIDs: entry.widgets.map((widget) => widget.id),
    capabilities: entry.capabilities,
    releaseChannel: "stable",
    currentReleaseID: entry.release.id,
  };
}

function widgetFor(entry: ToshCompanyProduct, widget: ToshCompanyWidget): Widget {
  const previewImages = entry.screenshots
    .filter((screenshot) => screenshot.source === `${widget.id}-sheet.png`)
    .map(({ path, width, height, contentType }) => ({ path, width, height, contentType }));
  return {
    id: widget.id,
    componentID: entry.component.id,
    name: widget.title,
    icon: entry.icon || "tosh",
    description: widget.style || `${widget.title} for ${entry.title}.`,
    previewImages,
    supportedSizes: widget.sizes,
    layoutDescription: widget.style || "Declarative public preview metadata.",
    states: ["ready"],
    settingsSchema: [],
    actions: [],
    capabilityIDs: entry.capabilities.map((capability) => capability.id),
    portIDs: [],
    available: true,
  };
}

function releaseFor(entry: ToshCompanyProduct): Release {
  return {
    id: entry.release.id,
    componentID: entry.component.id,
    version: entry.release.version || TOSH_COMPANY_RELEASE_VERSION,
    releaseNotes: entry.release.releaseNotes || entry.tagline,
    artifact: entry.release.artifact,
    signature: {
      algorithm: "Ed25519",
      keyID: signingKey.keyID,
      publicKey: signingKey.publicKey,
      signature: "tosh-company-release-signature",
      verified: true,
      verifiedAt: fixtureNow,
    },
    compatibility: {
      hostID: TOSH_COMPANY_HOST_ID,
      packageFormat: "notchbridge",
      hostVersion: { minimum: "1.0.0" },
      sdkVersion: { minimum: "1.0.0" },
      platformVersion: { minimum: "14.0.0", maximum: "16.0.0" },
    },
    capabilityDiff: entry.capabilities,
    reviewStatus: "passed",
    status: "published",
    publishedAt: fixtureNow,
    createdAt: fixtureNow,
    updatedAt: fixtureNow,
  };
}

export async function seedToshCompanyFixture(store: MarketplaceStore): Promise<void> {
  await store.savePublisher(publisherFor(TOSH_COMPANY_PRODUCTS));
  for (const entry of TOSH_COMPANY_PRODUCTS.products) {
    await store.saveProduct(productFor(entry));
    await store.saveComponent(componentFor(entry));
    for (const widget of entry.widgets) await store.saveWidget(widgetFor(entry, widget));
    await store.saveRelease(releaseFor(entry));
  }
}
