import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createMarketplaceWebHandler, type MarketplaceWebAssets } from "./server";
import { composeMarketplaceShell, createMarketplaceSiteHandler, injectMarketplaceAddress, type MarketplaceSiteHandler } from "./static-site";

const PNG_BYTES = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 1, 2, 3]);

let root = "";
let outside = "";
let site = "";
let handler: MarketplaceSiteHandler;

function request(path: string, init?: RequestInit): Request {
  return new Request(`https://marketplace.test${path}`, init);
}

async function get(path: string, init?: RequestInit): Promise<Response> {
  const response = await handler(request(path, init));
  if (!response) throw new Error(`Site handler ignored ${path}.`);
  return response;
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "tosh-site-root-"));
  outside = await mkdtemp(join(tmpdir(), "tosh-site-outside-"));
  site = join(root, "site");
  await mkdir(join(site, "shared", "brand"), { recursive: true });
  await mkdir(join(site, "notchintosh"), { recursive: true });
  await mkdir(join(site, "empty"), { recursive: true });
  await writeFile(join(site, "shared", "tosh.css"), ".nav{color:#fff}");
  await writeFile(join(site, "shared", "menubar.js"), "export const menubar = true;");
  await writeFile(join(site, "shared", "data.json"), '{"ok":true}');
  await writeFile(join(site, "shared", "art.svg"), "<svg xmlns='http://www.w3.org/2000/svg'/>");
  await writeFile(join(site, "shared", "pic.webp"), PNG_BYTES);
  await writeFile(join(site, "shared", "font.woff2"), PNG_BYTES);
  await writeFile(join(site, "shared", "brand", "tosh-logo-96.png"), PNG_BYTES);
  await writeFile(join(site, "shared", "script.js.map"), "{}");
  await writeFile(join(site, "shared", ".hidden.css"), ".secret{}");
  await writeFile(join(site, ".env"), "TOKEN=1");
  await writeFile(join(site, "notes.txt"), "not served");
  await writeFile(join(site, "notchintosh", "index.html"), "<!doctype html><html><head><title>NotchinTosh</title></head><body></body></html>");
  await writeFile(join(site, "notchintosh", "marked.html"), '<html><head><meta name="tosh:marketplace" content="https://market.example/"></head></html>');
  await writeFile(join(outside, "secret.css"), ".leak{}");
  await symlink(join(outside, "secret.css"), join(site, "escape.css"));
  handler = (await createMarketplaceSiteHandler(site)) as MarketplaceSiteHandler;
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
  await rm(outside, { recursive: true, force: true });
});

describe("read-only website mount", () => {
  test("serves allowlisted files with correct content types and revalidation headers", async () => {
    const expected: Readonly<Record<string, string>> = {
      "/site/shared/tosh.css": "text/css; charset=utf-8",
      "/site/shared/menubar.js": "text/javascript; charset=utf-8",
      "/site/shared/data.json": "application/json; charset=utf-8",
      "/site/shared/art.svg": "image/svg+xml",
      "/site/shared/pic.webp": "image/webp",
      "/site/shared/font.woff2": "font/woff2",
      "/site/shared/brand/tosh-logo-96.png": "image/png",
      "/site/notchintosh/index.html": "text/html; charset=utf-8",
    };
    for (const [path, contentType] of Object.entries(expected)) {
      const response = await get(path);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe(contentType);
      expect(response.headers.get("cache-control")).toBe("no-cache");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    }
    expect(await (await get("/site/shared/tosh.css")).text()).toBe(".nav{color:#fff}");
    expect(new Uint8Array(await (await get("/site/shared/brand/tosh-logo-96.png")).arrayBuffer())).toEqual(PNG_BYTES);
  });

  test("answers HEAD with the same headers and no body, and rejects every other method", async () => {
    const head = await get("/site/shared/tosh.css", { method: "HEAD" });
    expect(head.status).toBe(200);
    expect(head.headers.get("content-type")).toBe("text/css; charset=utf-8");
    expect(head.headers.get("content-length")).toBe(String(".nav{color:#fff}".length));
    expect(await head.text()).toBe("");
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      const response = await get("/site/shared/tosh.css", { method });
      expect(response.status).toBe(405);
      expect(response.headers.get("allow")).toBe("GET, HEAD");
    }
  });

  test("rejects disallowed extensions, dotfiles, and missing files", async () => {
    for (const path of ["/site/notes.txt", "/site/shared/script.js.map", "/site/shared/.hidden.css", "/site/.env", "/site/shared/missing.css", "/site/shared/tosh.css.bak"]) {
      expect((await get(path)).status).toBe(404);
    }
  });

  test("blocks path traversal in every encoding and symlink escapes", async () => {
    const attempts = [
      "/site/../secret.css",
      "/site/%2e%2e/secret.css",
      "/site/%2E%2E%2Fsecret.css",
      "/site/..%2fsecret.css",
      "/site/shared/../../secret.css",
      "/site/shared/%2e%2e/%2e%2e/secret.css",
      "/site/shared%5c..%5ctosh.css",
      "/site/shared/tosh.css%00.png",
      "/site/%252e%252e/secret.css",
      "/site/escape.css",
    ];
    for (const path of attempts) {
      const response = await handler(new Request(new URL(`https://marketplace.test${path}`).href));
      expect(response?.status ?? 404).toBe(404);
    }
    expect(await (await get("/site/escape.css")).text()).not.toContain(".leak");
  });

  test("redirects directories to a trailing slash and serves their index with the Marketplace address injected once", async () => {
    const redirect = await get("/site/notchintosh");
    expect(redirect.status).toBe(308);
    expect(redirect.headers.get("location")).toBe("/site/notchintosh/");
    const index = await (await get("/site/notchintosh/")).text();
    expect(index.match(/name="tosh:marketplace"/g)?.length).toBe(1);
    expect(index).toContain('<meta name="tosh:marketplace" content="/catalog">\n</head>');
    expect(await (await get("/site/notchintosh/")).text()).toBe(index);
    expect((await get("/site/empty/")).status).toBe(404);
    expect((await get("/site/shared/tosh.css/")).status).toBe(404);
  });

  test("keeps an existing Marketplace address and escapes a custom one", async () => {
    expect(await (await get("/site/notchintosh/marked.html")).text()).toContain('content="https://market.example/"');
    expect((await (await get("/site/notchintosh/marked.html")).text()).match(/tosh:marketplace/g)?.length).toBe(1);
    expect(injectMarketplaceAddress("<html><head></head></html>", 'https://m.example/?a="b"&c=<d>')).toBe(
      '<html><head>  <meta name="tosh:marketplace" content="https://m.example/?a=&quot;b&quot;&amp;c=&lt;d&gt;">\n</head></html>',
    );
    const custom = (await createMarketplaceSiteHandler(site, { marketplaceAddress: "https://market.example/catalog" })) as MarketplaceSiteHandler;
    const html = await (await custom(request("/site/notchintosh/")) as Response).text();
    expect(html).toContain('content="https://market.example/catalog"');
  });

  test("ignores paths outside the mount and returns no handler for a missing or non-directory root", async () => {
    expect(await handler(request("/catalog"))).toBeUndefined();
    expect(await handler(request("/assets/catalog.css"))).toBeUndefined();
    expect(await handler(request("/sitemap.xml"))).toBeUndefined();
    expect(await createMarketplaceSiteHandler(join(root, "does-not-exist"))).toBeUndefined();
    expect(await createMarketplaceSiteHandler(join(site, "shared", "tosh.css"))).toBeUndefined();
  });
});

describe("Marketplace shell composition", () => {
  const html = '<head><!--tosh:site-head--></head><body><div id=app></div><!--tosh:site-body--><script type="module" src="/assets/catalog.js"></script></body>';
  const assets: MarketplaceWebAssets = { html, script: "console.log('catalog')", accountScript: "console.log('account')", styles: ".catalog{}", liquidStyles: ".liquid{}" };

  test("adds the website layer to the shell only when the mount exists", () => {
    const mounted = composeMarketplaceShell(html, true);
    expect(mounted).toContain('<meta name="tosh:marketplace" content="/catalog" />');
    expect(mounted).toContain('href="/site/shared/tosh.css"');
    expect(mounted).toContain('href="/site/shared/menubar.css"');
    expect(mounted).toContain('import { mountMenuBar } from "/site/shared/menubar.js"');
    expect(mounted).toContain('mountMenuBar({ current: "marketplace" })');
    expect(mounted).not.toContain("<!--tosh:");
    const bare = composeMarketplaceShell(html, false);
    expect(bare).toBe('<head></head><body><div id=app></div><script type="module" src="/assets/catalog.js"></script></body>');
  });

  test("serves the site before the shell, mounts the menu bar on every SPA route, and exposes the liquid layer", async () => {
    const web = createMarketplaceWebHandler(async () => new Response("api"), assets, undefined, handler);
    for (const path of ["/", "/catalog", "/products/product.focus-field-guide", "/account", "/publishers/publisher.field-guide/dashboard"]) {
      const response = await web(request(path));
      expect(response.status).toBe(200);
      const body = await response.text();
      expect(body).toContain('mountMenuBar({ current: "marketplace" })');
      expect(body.indexOf("<div id=app></div>")).toBeLessThan(body.indexOf("mountMenuBar"));
      const accountRoute = path === "/account" || path.endsWith("/dashboard");
      expect(body).toContain(accountRoute ? 'src="/assets/account.js"' : 'src="/assets/catalog.js"');
      expect(body).not.toContain(accountRoute ? 'src="/assets/catalog.js"' : 'src="/assets/account.js"');
    }
    expect(await (await web(request("/site/shared/tosh.css"))).text()).toBe(".nav{color:#fff}");
    expect((await web(request("/site/notes.txt"))).status).toBe(404);
    expect(await (await web(request("/assets/liquid.css"))).text()).toBe(".liquid{}");
    const head = await web(request("/assets/liquid.css", { method: "HEAD" }));
    expect(head.status).toBe(200);
    expect(head.headers.get("content-type")).toBe("text/css; charset=utf-8");
  });

  test("keeps the shell free of the website layer when no mount is configured", async () => {
    const web = createMarketplaceWebHandler(async () => new Response("api"), assets);
    const body = await (await web(request("/catalog"))).text();
    expect(body).not.toContain("mountMenuBar");
    expect(body).not.toContain("/site/");
    expect((await web(request("/site/shared/tosh.css"))).status).toBe(404);
  });
});
