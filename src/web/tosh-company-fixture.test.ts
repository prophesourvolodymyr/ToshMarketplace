import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "bun:test";

import { assertPublicMetadataSafe, isSemver, isValidDigest } from "../domain";
import { renderCatalogState, renderProductState, toCatalogViewModel, toProductViewModel } from "./catalog";
import { createMarketplaceWebFixture } from "./dev-fixture";
import { createMarketplaceProductAssetHandler, createMarketplaceWebHandler, createMarketplaceWidgetPreviewHandler } from "./server";
import {
  TOSH_COMPANY_HOST_ID,
  TOSH_COMPANY_PRODUCTS,
  TOSH_COMPANY_PUBLISHER_ID,
  TOSH_COMPANY_RELEASE_VERSION,
  type ToshCompanyCategory,
} from "./tosh-company-fixture";

async function fixtureData() {
  const fixture = await createMarketplaceWebFixture();
  const hosts = await fixture.catalog.listHosts();
  const page = await fixture.catalog.search({ pageSize: 100 });
  return { fixture, hosts, page };
}

describe("Tosh Company marketplace collection", () => {
  test("builds every generated product from the synced data without public metadata errors", async () => {
    const { fixture, hosts, page } = await fixtureData();
    expect(page.total).toBeGreaterThanOrEqual(4 + TOSH_COMPANY_PRODUCTS.products.length);
    const publisher = await fixture.store.getPublisher(TOSH_COMPANY_PUBLISHER_ID);
    expect(publisher?.status).toBe("active");
    expect(publisher?.displayName).toBe("Tosh Company");
    expect(publisher?.signingKeys.length).toBeGreaterThan(0);
    expect(TOSH_COMPANY_PRODUCTS.products.length).toBeGreaterThan(0);
    const productIDs = TOSH_COMPANY_PRODUCTS.products.map((entry) => entry.productID);
    expect(new Set(productIDs).size).toBe(productIDs.length);
    expect(productIDs.every((productID) => productID.startsWith("tosh."))).toBe(true);
    for (const entry of TOSH_COMPANY_PRODUCTS.products) {
      const detail = await fixture.catalog.getProduct(entry.productID);
      expect(detail).toBeDefined();
      if (!detail) continue;
      expect(() => assertPublicMetadataSafe(detail)).not.toThrow();
      expect(detail.publisherID).toBe(TOSH_COMPANY_PUBLISHER_ID);
      expect(detail.name).toBe(entry.title);
      expect(detail.shortDescription).toBe(entry.tagline);
      expect(detail.compatibleHostIDs).toEqual([TOSH_COMPANY_HOST_ID]);
      expect(detail.components).toHaveLength(1);
      expect(detail.components[0]?.widgets).toHaveLength(entry.widgets.length);
      expect(detail.components[0]?.installable).toBe(true);
      expect(detail.screenshots.length).toBeLessThanOrEqual(4);
      for (const screenshot of detail.screenshots) {
        expect(screenshot.path.startsWith(`/assets/tosh/${entry.productID}/shot-`)).toBe(true);
        expect(screenshot.contentType).toBe("image/png");
        expect(screenshot.width).toBeGreaterThan(0);
        expect(screenshot.height).toBeGreaterThan(0);
        const filename = screenshot.path.split("/").pop() ?? "";
        expect(existsSync(fileURLToPath(new URL(`./assets/tosh/${entry.productID}/${filename}`, import.meta.url)))).toBe(true);
      }
      const firstWidget = entry.widgets[0];
      if (firstWidget) {
        const publicWidget = await fixture.catalog.getPublicWidget(firstWidget.id);
        expect(publicWidget?.name).toBe(firstWidget.title);
      }
      const model = toProductViewModel(detail, hosts);
      const markup = renderProductState({
        kind: "ready",
        route: { kind: "product", productID: entry.productID, returnHostIDs: [], returnText: "", detailTab: "overview" },
        model,
      });
      expect(markup).toContain(entry.title);
      expect(markup).toContain("bridge-showcase");
      expect(markup).toContain("Install");
    }
  });

  test("finds a Tosh Company product by one of its widget titles", async () => {
    const { fixture } = await fixtureData();
    const entry = TOSH_COMPANY_PRODUCTS.products.find((product) => product.widgets.length > 0);
    expect(entry).toBeDefined();
    if (!entry) return;
    const widget = entry.widgets[0];
    expect(widget).toBeDefined();
    if (!widget) return;
    const page = await fixture.catalog.search({ text: widget.title, pageSize: 100 });
    expect(page.items.map((item) => item.productID)).toContain(entry.productID);
    expect(page.items.find((item) => item.productID === entry.productID)?.publisherName).toBe("Tosh Company");
  });

  test("places every Tosh Company product in the declared marketplace categories", async () => {
    const { hosts, page } = await fixtureData();
    const model = toCatalogViewModel(page, hosts);
    const categories: readonly ToshCompanyCategory[] = ["work", "play", "create", "develop"];
    const discover = renderCatalogState({
      kind: "ready",
      route: { text: "", hostIDs: [], page: 1, pageSize: 100, tab: "discover", category: "all" },
      model,
    });
    for (const entry of TOSH_COMPANY_PRODUCTS.products) {
      expect(discover).toContain(`data-product-id="${entry.productID}"`);
    }
    for (const entry of TOSH_COMPANY_PRODUCTS.products) {
      expect(entry.marketplaceCategories.length).toBeGreaterThan(0);
      expect(entry.tags.filter((tag) => categories.some((category) => category === tag)).sort()).toEqual([...entry.marketplaceCategories].sort());
      for (const category of entry.marketplaceCategories) {
        const markup = renderCatalogState({
          kind: "ready",
          route: { text: "", hostIDs: [], page: 1, pageSize: 100, tab: "categories", category },
          model,
        });
        expect(markup).toContain(`data-product-id="${entry.productID}"`);
      }
    }
    for (const category of categories) {
      const markup = renderCatalogState({
        kind: "ready",
        route: { text: "", hostIDs: [], page: 1, pageSize: 100, tab: "categories", category },
        model,
      });
      for (const entry of TOSH_COMPANY_PRODUCTS.products) {
        if (entry.marketplaceCategories.includes(category)) continue;
        expect(markup).not.toContain(`data-product-id="${entry.productID}"`);
      }
    }
  });

  test("publishes one well-formed 1.0.0 release with a local artifact reference per product", async () => {
    const { fixture } = await fixtureData();
    for (const entry of TOSH_COMPANY_PRODUCTS.products) {
      const component = await fixture.store.getComponent(entry.component.id);
      const release = await fixture.store.getRelease(entry.release.id);
      expect(component?.productID).toBe(entry.productID);
      expect(component?.hostID).toBe(TOSH_COMPANY_HOST_ID);
      expect(component?.packageFormat).toBe("notchbridge");
      expect(component?.currentReleaseID).toBe(entry.release.id);
      expect(component?.widgetIDs).toEqual(entry.widgets.map((widget) => widget.id));
      expect(release).toBeDefined();
      if (!release) continue;
      expect(release.componentID).toBe(entry.component.id);
      expect(release.version).toBe(TOSH_COMPANY_RELEASE_VERSION);
      expect(isSemver(release.version)).toBe(true);
      expect(release.status).toBe("published");
      expect(release.reviewStatus).toBe("passed");
      expect(release.signature.verified).toBe(true);
      expect(release.compatibility.hostID).toBe(TOSH_COMPANY_HOST_ID);
      expect(release.compatibility.packageFormat).toBe("notchbridge");
      expect(release.artifact.objectKey).toMatch(new RegExp(`^widgets/${entry.bridgeDirectory}/dist/${entry.bridgeDirectory}\\.notchbridge$`));
      expect(release.artifact.binaryName).toBe(entry.bridgeDirectory);
      expect(release.artifact.contentType).toBe("application/vnd.tosh.notchbridge");
      expect(release.artifact.immutable).toBe(true);
      expect(isValidDigest(release.artifact.digest)).toBe(true);
      expect(isValidDigest(release.artifact.binaryDigest)).toBe(true);
      expect(release.artifact.sizeBytes).toBeGreaterThanOrEqual(0);
      expect(release.artifact.fileCount).toBeGreaterThanOrEqual(0);
      const detail = await fixture.catalog.getProduct(entry.productID);
      expect(detail?.components[0]?.release.version).toBe(TOSH_COMPANY_RELEASE_VERSION);
      expect(detail?.components[0]?.release.id).toBe(entry.release.id);
    }
  });

  test("serves public widget previews for Tosh Company widgets", async () => {
    const { fixture } = await fixtureData();
    const entry = TOSH_COMPANY_PRODUCTS.products.find((product) => product.widgets.length > 0);
    const widget = entry?.widgets[0];
    expect(widget).toBeDefined();
    if (!widget) return;
    const handler = createMarketplaceWidgetPreviewHandler(fixture.catalog);
    const response = await handler(new Request(`https://marketplace.test/assets/widget-previews/${encodeURIComponent(widget.id)}.svg`));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/svg+xml; charset=utf-8");
    const svg = await response.text();
    expect(svg).toContain(widget.title.split(" ")[0] ?? widget.title);
  });

  test("serves copied contact-sheet screenshots from the dev asset route", async () => {
    const entry = TOSH_COMPANY_PRODUCTS.products.find((product) => product.screenshots.length > 0);
    expect(entry).toBeDefined();
    const screenshot = entry?.screenshots[0];
    if (!screenshot) return;
    const handler = createMarketplaceWebHandler(
      async () => new Response("api"),
      { html: "", script: "", styles: "" },
      undefined,
      undefined,
      createMarketplaceProductAssetHandler(),
    );
    const response = await handler(new Request(`https://marketplace.test${screenshot.path}`));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(0);
    const head = await handler(new Request(`https://marketplace.test${screenshot.path}`, { method: "HEAD" }));
    expect(head.status).toBe(200);
    expect((await head.arrayBuffer()).byteLength).toBe(0);
    const traversal = await handler(new Request("https://marketplace.test/assets/tosh/%2e%2e/tosh-company-products.json"));
    expect(traversal.status).toBe(404);
    const missing = await handler(new Request(`https://marketplace.test/assets/tosh/${entry.productID}/shot-99.png`));
    expect(missing.status).toBe(404);
  });
});
