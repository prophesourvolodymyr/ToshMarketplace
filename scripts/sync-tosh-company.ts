import { createHash } from "node:crypto";
import { createReadStream, type Stats } from "node:fs";
import { spawnSync } from "node:child_process";
import { copyFile, mkdir, open, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const MARKETPLACE_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const SOURCE_ROOT = resolve(MARKETPLACE_ROOT, "..", "NotchinTosh", "widgets");
const OUTPUT_JSON = join(MARKETPLACE_ROOT, "src", "web", "tosh-company-products.json");
const ASSET_ROOT = join(MARKETPLACE_ROOT, "src", "web", "assets", "tosh");
const MAX_PREVIEW_BYTES = 400 * 1024;
const VERSION = "1.0.0";
const ACCENT = "tosh-company";
const PRESENTATION_CATEGORIES = ["work", "play", "create", "develop"] as const;

type PresentationCategory = (typeof PRESENTATION_CATEGORIES)[number];
type Risk = "none" | "low" | "medium" | "high" | "sensitive";
type ContentType = "image/png" | "image/jpeg" | "image/webp";

interface NormalizedCapability {
  id: string;
  title: string;
  explanation: string;
  risk: Risk;
  dataClasses: string[];
}

interface NormalizedWidget {
  id: string;
  title: string;
  sizes: string[];
  style: string;
}

interface NormalizedScreenshot {
  path: string;
  source: string;
  width: number;
  height: number;
  contentType: ContentType;
}

interface NormalizedArtifact {
  digest: string;
  objectKey: string;
  sizeBytes: number;
  contentType: string;
  fileCount: number;
  binaryName: string;
  binaryDigest: string;
  immutable: true;
}

interface NormalizedProduct {
  productID: string;
  bridgeDirectory: string;
  title: string;
  tagline: string;
  description: string;
  icon: string;
  category: string;
  marketplaceCategories: PresentationCategory[];
  capabilities: NormalizedCapability[];
  tags: string[];
  widgets: NormalizedWidget[];
  screenshots: NormalizedScreenshot[];
  component: { id: string; bridgeID: string };
  release: { id: string; version: string; releaseNotes: string; artifact: NormalizedArtifact };
  fixes: string[];
  warnings: string[];
}

interface OutputFile {
  publisher: { id: string; username: string; displayName: string };
  products: Omit<NormalizedProduct, "fixes" | "warnings">[];
  warnings: string[];
}

function collapse(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function textValue(value: unknown): string {
  return typeof value === "string" ? collapse(value) : "";
}

function stringList(value: unknown): string[] {
  if (typeof value === "string") return value.split(",").map(textValue).filter(Boolean);
  if (!Array.isArray(value)) return [];
  return value.map(textValue).filter(Boolean);
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function titleFromDirectory(name: string): string {
  const base = name.replace(/Bridge$/, "").replace(/^_/, "");
  return collapse(base.replace(/([a-z0-9])([A-Z])/g, "$1 $2"));
}

function categoryList(category: string, tags: readonly string[]): PresentationCategory[] {
  const words = `${category} ${tags.join(" ")}`.toLowerCase();
  const found = new Set<PresentationCategory>();
  if (/(develop|code|coding|script|terminal|git|api|debug|system|shell)/.test(words)) found.add("develop");
  if (/(create|note|design|photo|draw|write|writing|studio|music|obsidian|record)/.test(words)) found.add("create");
  if (/(play|weather|game|entertain|meditat|ambient|moon|now playing|relax)/.test(words)) found.add("play");
  if (/(work|productiv|task|todo|calendar|reminder|fit|health|time|finance|stock|transfer|message|meeting|project|planning|focus|shortcut)/.test(words)) found.add("work");
  if (found.size === 0) found.add("work");
  return PRESENTATION_CATEGORIES.filter((item) => found.has(item));
}

function riskFor(value: unknown, explanation: string): Risk {
  const declared = typeof value === "string" ? value.toLowerCase() : "";
  if (declared === "none" || declared === "low" || declared === "medium" || declared === "high" || declared === "sensitive") return declared;
  return /(network|internet|clipboard|keyboard|screen|file|shell|system|lock|sleep|shutdown|restart|shortcut|script)/i.test(explanation) ? "medium" : "low";
}

function capabilityTitle(explanation: string, index: number): string {
  const firstSentence = explanation.split(/(?<=[.!?])\s/)[0] ?? explanation;
  if (firstSentence.length <= 64) return firstSentence || `Declared capability ${index + 1}`;
  const cut = firstSentence.slice(0, 63);
  const boundary = cut.lastIndexOf(" ");
  return `${(boundary > 24 ? cut.slice(0, boundary) : cut).trimEnd()}…`;
}

function normalizeCapabilities(value: unknown, slug: string, warnings: string[]): NormalizedCapability[] {
  const items = Array.isArray(value) ? value : value ? [value] : [];
  const capabilities: NormalizedCapability[] = [];
  const seen = new Set<string>();
  for (const [index, item] of items.entries()) {
    const record = typeof item === "string" ? { explanation: item } : item && typeof item === "object" ? (item as Record<string, unknown>) : undefined;
    if (!record) {
      warnings.push(`capability ${index + 1} was not text and was skipped`);
      continue;
    }
    const explanation = textValue(record.explanation ?? record.description ?? record.detail ?? record.text ?? (typeof item === "string" ? item : ""));
    if (!explanation) {
      warnings.push(`capability ${index + 1} had no explanation and was skipped`);
      continue;
    }
    const title = textValue(record.title ?? record.name) || capabilityTitle(explanation, index);
    const id = textValue(record.id) || `capability.${ACCENT}.${slug}.${index + 1}`;
    if (seen.has(id)) {
      warnings.push(`duplicate capability id ${id} was skipped`);
      continue;
    }
    seen.add(id);
    capabilities.push({
      id,
      title,
      explanation,
      risk: riskFor(record.risk, explanation),
      dataClasses: stringList(record.dataClasses ?? record.data),
    });
  }
  return capabilities;
}

function normalizeSizes(value: unknown, warnings: string[], widgetID: string): string[] {
  const sizes = stringList(value).map((size) => size.toLowerCase());
  const unique = [...new Set(sizes)];
  if (unique.length === 0) {
    warnings.push(`widget ${widgetID} had no sizes, defaulted to large`);
    return ["large"];
  }
  return unique;
}

function normalizeWidgets(value: unknown, widgetPrefix: string, warnings: string[]): NormalizedWidget[] {
  const items = Array.isArray(value) ? value : value ? [value] : [];
  const widgets: NormalizedWidget[] = [];
  const seen = new Set<string>();
  for (const [index, item] of items.entries()) {
    const record = typeof item === "string" ? { title: item } : item && typeof item === "object" ? (item as Record<string, unknown>) : undefined;
    if (!record) {
      warnings.push(`widget ${index + 1} was not an object and was skipped`);
      continue;
    }
    const rawTitle = textValue(record.title ?? record.name ?? record.label);
    const rawID = textValue(record.id ?? record.widgetID ?? record.identifier);
    const id = rawID || `${widgetPrefix}.${slugify(rawTitle || `widget-${index + 1}`)}`;
    const title = rawTitle || capabilityTitle(id.split(".").pop() ?? `Widget ${index + 1}`, index);
    if (seen.has(id)) {
      warnings.push(`duplicate widget id ${id} was skipped`);
      continue;
    }
    seen.add(id);
    widgets.push({
      id,
      title,
      sizes: normalizeSizes(record.sizes ?? record.size, warnings, id),
      style: textValue(record.style ?? record.layout ?? record.description),
    });
  }
  return widgets;
}

function normalizeProductID(raw: string, title: string, directory: string, fixes: string[]): string {
  const candidate = raw.trim().toLowerCase();
  if (/^tosh\.[a-z0-9][a-z0-9.-]*$/.test(candidate)) return candidate;
  const source = candidate.includes(".") ? (candidate.split(".").pop() ?? "") : candidate;
  const slug = slugify(source || title || directory) || slugify(directory) || "product";
  fixes.push(`productID normalised to tosh.${slug}`);
  return `tosh.${slug}`;
}

async function readPngSize(path: string): Promise<{ width: number; height: number }> {
  const handle = await open(path, "r");
  try {
    const header = Buffer.alloc(24);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    if (bytesRead < 24 || header[0] !== 0x89 || header.toString("ascii", 1, 4) !== "PNG") return { width: 1, height: 1 };
    return { width: Math.max(1, header.readUInt32BE(16)), height: Math.max(1, header.readUInt32BE(20)) };
  } finally {
    await handle.close();
  }
}

async function resizePreview(source: string, destination: string, warnings: string[]): Promise<void> {
  const size = await readPngSize(source);
  let maximum = Math.min(1600, Math.max(size.width, size.height));
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const result = spawnSync("sips", ["-Z", String(maximum), source, "--out", destination], { stdio: "ignore" });
    if (result.status !== 0) {
      warnings.push(`sips could not resize ${source}; copied the original`);
      await copyFile(source, destination);
      return;
    }
    const output = await stat(destination);
    if (output.size <= MAX_PREVIEW_BYTES) return;
    maximum = Math.max(320, Math.round(maximum * 0.8));
  }
  warnings.push(`${source} stayed above 400 KB after resizing`);
}

async function copyPreview(source: string, destination: string, warnings: string[]): Promise<void> {
  const sourceStats = await stat(source);
  let currentStats: Stats | undefined;
  try {
    currentStats = await stat(destination);
  } catch {
    currentStats = undefined;
  }
  if (currentStats && currentStats.mtimeMs >= sourceStats.mtimeMs && currentStats.size <= MAX_PREVIEW_BYTES) return;
  if (sourceStats.size > MAX_PREVIEW_BYTES) await resizePreview(source, destination, warnings);
  else await copyFile(source, destination);
}

async function previewCandidates(directory: string, widgets: readonly NormalizedWidget[]): Promise<string[]> {
  let names: string[];
  try {
    names = (await readdir(directory)).filter((name) => name.toLowerCase().endsWith(".png"));
  } catch {
    return [];
  }
  const byLower = new Map(names.map((name) => [name.toLowerCase(), name]));
  const primary: string[] = [];
  for (const widget of widgets) {
    const id = widget.id.toLowerCase();
    const match = byLower.get(`${id}-sheet.png`) ?? byLower.get(`${id}.png`);
    if (match && !primary.includes(match)) primary.push(match);
  }
  const ordered: string[] = primary.slice(0, 2);
  const live = byLower.get("live-activities.png");
  if (live) ordered.push(live);
  for (const name of primary.slice(2)) {
    if (!ordered.includes(name)) ordered.push(name);
  }
  for (const name of [...names].sort((left, right) => left.localeCompare(right))) {
    if (!ordered.includes(name)) ordered.push(name);
  }
  return ordered.slice(0, 4);
}

async function collectFiles(directory: string): Promise<string[]> {
  const files: string[] = [];
  const walk = async (current: string): Promise<void> => {
    const entries = await readdir(current, { withFileTypes: true });
    for (const entry of entries) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile()) files.push(path);
    }
  };
  await walk(directory);
  return files.sort((left, right) => left.localeCompare(right));
}

async function hashFile(path: string): Promise<string> {
  const hasher = createHash("sha256");
  for await (const chunk of createReadStream(path)) hasher.update(chunk);
  return hasher.digest("hex");
}

async function artifactFor(directory: string, bridge: string, productID: string): Promise<NormalizedArtifact> {
  const packageDirectory = join(directory, "dist", `${bridge}.notchbridge`);
  const objectKey = `widgets/${bridge}/dist/${bridge}.notchbridge`;
  const fallbackDigest = createHash("sha256").update(`${productID}@${VERSION}`).digest("hex");
  let digest = fallbackDigest;
  let binaryDigest = createHash("sha256").update(`${productID}@${VERSION}#binary`).digest("hex");
  let sizeBytes = 0;
  let fileCount = 0;
  try {
    const files = await collectFiles(packageDirectory);
    fileCount = files.length;
    const hasher = createHash("sha256");
    let binaryPath = "";
    for (const file of files) {
      const stats = await stat(file);
      sizeBytes += stats.size;
      hasher.update(relative(packageDirectory, file).split(sep).join("/"));
      hasher.update("\0");
      for await (const chunk of createReadStream(file)) hasher.update(chunk);
      if (relative(packageDirectory, file) === bridge) binaryPath = file;
    }
    if (fileCount > 0) digest = hasher.digest("hex");
    if (binaryPath) binaryDigest = await hashFile(binaryPath);
  } catch {
    digest = fallbackDigest;
    binaryDigest = createHash("sha256").update(`${productID}@${VERSION}#binary`).digest("hex");
  }
  return {
    digest,
    objectKey,
    sizeBytes,
    contentType: "application/vnd.tosh.notchbridge",
    fileCount,
    binaryName: bridge,
    binaryDigest,
    immutable: true,
  };
}

async function normalize(directory: string, raw: Record<string, unknown>): Promise<NormalizedProduct> {
  const fixes: string[] = [];
  const warnings: string[] = [];
  const bridge = directory;
  const rawID = textValue(raw.productID ?? raw.id);
  const title = textValue(raw.title ?? raw.name ?? raw.displayName) || titleFromDirectory(directory);
  if (!textValue(raw.title ?? raw.name ?? raw.displayName)) fixes.push("title derived from bridge directory");
  const productID = normalizeProductID(rawID || `tosh.${slugify(title)}`, title, directory, fixes);
  const description = textValue(raw.description ?? raw.body ?? raw.longDescription);
  const tagline = textValue(raw.tagline ?? raw.shortDescription ?? raw.summary) || description.split(/(?<=[.!?])\s/)[0] || `${title} for NotchinTosh.`;
  if (!textValue(raw.tagline ?? raw.shortDescription ?? raw.summary)) fixes.push("tagline derived from description");
  if (!description) fixes.push("description derived from tagline");
  const slug = productID.replace(/^tosh\./, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "product";
  const category = textValue(raw.category).toLowerCase() || "productivity";
  if (!textValue(raw.category)) fixes.push("category defaulted to productivity");
  const rawTags = stringList(raw.tags);
  const presentation = categoryList(category, rawTags);
  const tags = [...new Set([...rawTags, ...presentation])];
  if (!rawTags.join(" ").includes(presentation[0] ?? "")) fixes.push(`categories mapped to ${presentation.join(", ")}`);
  const capabilities = normalizeCapabilities(raw.capabilities, slug, warnings);
  const widgetPrefix = `com.toshcompany.${slug.replace(/-/g, "")}`;
  const widgets = normalizeWidgets(raw.widgets, widgetPrefix, warnings);
  if (widgets.length === 0) warnings.push("no widgets declared");
  const previewDirectory = join(SOURCE_ROOT, directory, "preview");
  const candidates = await previewCandidates(previewDirectory, widgets);
  const productAssetDirectory = join(ASSET_ROOT, productID);
  const screenshots: NormalizedScreenshot[] = [];
  if (candidates.length > 0) await mkdir(productAssetDirectory, { recursive: true });
  for (const [index, sourceName] of candidates.entries()) {
    const source = join(previewDirectory, sourceName);
    const destination = join(productAssetDirectory, `shot-${index + 1}.png`);
    await copyPreview(source, destination, warnings);
    const size = await readPngSize(destination);
    screenshots.push({
      path: `/assets/tosh/${productID}/shot-${index + 1}.png`,
      source: sourceName,
      width: size.width,
      height: size.height,
      contentType: "image/png",
    });
  }
  if (candidates.length === 0) warnings.push("no preview PNGs found");
  const desiredShots = new Set(candidates.map((_, index) => `shot-${index + 1}.png`));
  try {
    for (const name of await readdir(productAssetDirectory)) {
      if (/^shot-\d+\.png$/.test(name) && !desiredShots.has(name)) await rm(join(productAssetDirectory, name), { force: true });
    }
  } catch {
    undefined;
  }
  const componentID = `component.${ACCENT}.${slug}`;
  const releaseID = `release.${ACCENT}.${slug}.1`;
  const artifact = await artifactFor(join(SOURCE_ROOT, directory), bridge, productID);
  const icon = slug.split("-")[0] || "tosh";
  return {
    productID,
    bridgeDirectory: directory,
    title,
    tagline,
    description: description || tagline,
    icon,
    category,
    marketplaceCategories: presentation,
    capabilities,
    tags,
    widgets,
    screenshots,
    component: { id: componentID, bridgeID: productID },
    release: { id: releaseID, version: VERSION, releaseNotes: tagline, artifact },
    fixes,
    warnings,
  };
}

async function main(): Promise<void> {
  const entries = (await readdir(SOURCE_ROOT, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("_"))
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));
  const products: NormalizedProduct[] = [];
  const warnings: string[] = [];
  const usedIDs = new Map<string, string>();
  const usedWidgetIDs = new Set<string>();
  let skipped = 0;
  for (const directory of entries) {
    const manifestPath = join(SOURCE_ROOT, directory, "marketplace.json");
    let raw: unknown;
    try {
      raw = JSON.parse(await readFile(manifestPath, "utf8"));
    } catch (error) {
      try {
        await stat(manifestPath);
        warnings.push(`${directory}: marketplace.json could not be parsed (${error instanceof Error ? error.message : "unknown error"})`);
        skipped += 1;
      } catch {
        continue;
      }
      continue;
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      warnings.push(`${directory}: marketplace.json is not an object`);
      skipped += 1;
      continue;
    }
    const product = await normalize(directory, raw as Record<string, unknown>);
    const owner = usedIDs.get(product.productID);
    if (owner) {
      const original = product.productID;
      let suffix = 2;
      while (usedIDs.has(`${original}-${suffix}`)) suffix += 1;
      product.productID = `${original}-${suffix}`;
      product.fixes.push(`duplicate productID ${original} from ${owner} renamed to ${product.productID}`);
      product.component.id = `component.${ACCENT}.${product.productID.replace(/^tosh\./, "").replace(/[^a-z0-9]+/g, "-")}`;
      product.release.id = `release.${ACCENT}.${product.productID.replace(/^tosh\./, "").replace(/[^a-z0-9]+/g, "-")}.1`;
    }
    usedIDs.set(product.productID, directory);
    for (const widget of product.widgets) {
      if (!usedWidgetIDs.has(widget.id)) {
        usedWidgetIDs.add(widget.id);
        continue;
      }
      const suffix = product.productID.replace(/^tosh\./, "").replace(/[^a-z0-9]+/g, "-");
      const base = `${widget.id}.${suffix}`;
      let candidate = base;
      let counter = 2;
      while (usedWidgetIDs.has(candidate)) {
        candidate = `${base}-${counter}`;
        counter += 1;
      }
      product.fixes.push(`duplicate widget id ${widget.id} renamed to ${candidate}`);
      widget.id = candidate;
      usedWidgetIDs.add(candidate);
    }
    products.push(product);
  }
  const output: OutputFile = {
    publisher: { id: "publisher.tosh-company", username: "tosh-company", displayName: "Tosh Company" },
    products: products.map(({ fixes: _fixes, warnings: _warnings, ...rest }) => rest),
    warnings: [...warnings, ...products.flatMap((product) => product.warnings.map((warning) => `${product.bridgeDirectory}: ${warning}`))],
  };
  const serialized = `${JSON.stringify(output, null, 2)}\n`;
  let existing = "";
  try {
    existing = await readFile(OUTPUT_JSON, "utf8");
  } catch {
    existing = "";
  }
  if (existing !== serialized) {
    await mkdir(join(MARKETPLACE_ROOT, "src", "web"), { recursive: true });
    await writeFile(OUTPUT_JSON, serialized);
  }
  const headers = ["Product", "ID", "Widgets", "Shots", "Category", "Fixes"];
  const rows = products.map((product) => [
    product.title,
    product.productID,
    String(product.widgets.length),
    String(product.screenshots.length),
    product.marketplaceCategories.join("/"),
    String(product.fixes.length),
  ]);
  const widths = headers.map((header, index) => Math.max(header.length, ...rows.map((row) => row[index]?.length ?? 0)));
  const format = (row: readonly string[]): string => row.map((cell, index) => (cell ?? "").padEnd(widths[index] ?? 0)).join("  ");
  console.log(format(headers));
  console.log(widths.map((width) => "-".repeat(width)).join("  "));
  for (const row of rows) console.log(format(row));
  console.log("");
  console.log(`${products.length} product${products.length === 1 ? "" : "s"} synced from ${entries.length} bridge directories${skipped > 0 ? `, ${skipped} skipped` : ""}.`);
  for (const product of products) {
    for (const fix of product.fixes) console.log(`normalised ${product.productID}: ${fix}`);
  }
  if (output.warnings.length > 0) {
    console.log("");
    console.log("Warnings:");
    for (const warning of output.warnings) console.log(`- ${warning}`);
  }
  console.log("");
  console.log(`JSON: ${relative(MARKETPLACE_ROOT, OUTPUT_JSON)}`);
  console.log(`Assets: ${relative(MARKETPLACE_ROOT, ASSET_ROOT)}`);
  if (skipped > 0) process.exitCode = 1;
}

await main();
