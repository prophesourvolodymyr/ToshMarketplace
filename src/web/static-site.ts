import { readFile, realpath, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";

export const SITE_MOUNT_PREFIX = "/site/";
export const DEFAULT_MARKETPLACE_ADDRESS = "/catalog";

export const SITE_CONTENT_TYPES: Readonly<Record<string, string>> = {
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
};

export interface MarketplaceSiteOptions {
  marketplaceAddress?: string;
}

export type MarketplaceSiteHandler = (request: Request) => Promise<Response | undefined>;

export const SITE_SHELL_HEAD = `<meta name="tosh:marketplace" content="${DEFAULT_MARKETPLACE_ADDRESS}" />
    <link rel="stylesheet" href="${SITE_MOUNT_PREFIX}shared/tosh.css" />
    <link rel="stylesheet" href="${SITE_MOUNT_PREFIX}shared/menubar.css" />`;

export const SITE_SHELL_BODY = `<script type="module">
      import { mountMenuBar } from "${SITE_MOUNT_PREFIX}shared/menubar.js";
      import { observeEnhance } from "${SITE_MOUNT_PREFIX}shared/enhance.js";
      mountMenuBar({ current: "marketplace" });
      observeEnhance(document.body);
    </script>`;

export function composeMarketplaceShell(html: string, siteMounted: boolean): string {
  return html
    .replace("<!--tosh:site-head-->", siteMounted ? SITE_SHELL_HEAD : "")
    .replace("<!--tosh:site-body-->", siteMounted ? SITE_SHELL_BODY : "");
}

function escapeAttribute(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
}

export function injectMarketplaceAddress(html: string, address: string): string {
  if (/name=["']tosh:marketplace["']/i.test(html)) return html;
  return html.replace(/<\/head>/i, `  <meta name="tosh:marketplace" content="${escapeAttribute(address)}">\n</head>`);
}

function notFound(): Response {
  return new Response("Not found.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}

function safeSegments(remainder: string): { segments: string[]; trailingSlash: boolean } | undefined {
  let decoded: string;
  try {
    decoded = decodeURIComponent(remainder);
  } catch {
    return undefined;
  }
  if (decoded.includes("\0") || decoded.includes("\\")) return undefined;
  const parts = decoded.split("/");
  const trailingSlash = parts[parts.length - 1] === "";
  const segments = trailingSlash ? parts.slice(0, -1) : parts;
  if (segments.some((segment) => segment === "" || segment.startsWith("."))) return undefined;
  return { segments, trailingSlash };
}

async function isDirectory(path: string): Promise<boolean | undefined> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return undefined;
  }
}

export async function createMarketplaceSiteHandler(directory: string, options: MarketplaceSiteOptions = {}): Promise<MarketplaceSiteHandler | undefined> {
  let root: string;
  try {
    root = await realpath(resolve(directory));
    if (!(await stat(root)).isDirectory()) return undefined;
  } catch {
    return undefined;
  }
  const address = options.marketplaceAddress ?? DEFAULT_MARKETPLACE_ADDRESS;
  return async (request) => {
    const url = new URL(request.url);
    if (!url.pathname.startsWith(SITE_MOUNT_PREFIX)) return undefined;
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed.", { status: 405, headers: { allow: "GET, HEAD", "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
    }
    const parsed = safeSegments(url.pathname.slice(SITE_MOUNT_PREFIX.length));
    if (!parsed) return notFound();
    let target = join(root, ...parsed.segments);
    if (target !== root && !target.startsWith(root + sep)) return notFound();
    const directoryState = await isDirectory(target);
    if (directoryState === undefined) return notFound();
    if (directoryState) {
      if (!parsed.trailingSlash) return new Response(null, { status: 308, headers: { location: `${url.pathname}/${url.search}`, "cache-control": "no-store" } });
      target = join(target, "index.html");
    } else if (parsed.trailingSlash) {
      return notFound();
    }
    const extension = extname(target).toLowerCase();
    const contentType = SITE_CONTENT_TYPES[extension];
    if (!contentType) return notFound();
    let resolved: string;
    try {
      resolved = await realpath(target);
    } catch {
      return notFound();
    }
    if (!resolved.startsWith(root + sep)) return notFound();
    let body: Uint8Array<ArrayBuffer>;
    try {
      const file = await readFile(resolved);
      body = extension === ".html" ? new TextEncoder().encode(injectMarketplaceAddress(file.toString("utf8"), address)) : file;
    } catch {
      return notFound();
    }
    const headers = {
      "content-type": contentType,
      "content-length": String(body.byteLength),
      "cache-control": "no-cache",
      "x-content-type-options": "nosniff",
    };
    return new Response(request.method === "HEAD" ? null : body, { status: 200, headers });
  };
}
