import type { CatalogQuery, ID } from "./domain";
import { CatalogService } from "./catalog";
import type { MarketplaceStore, ArtifactStore, PackageFile } from "./storage";
import { PublishingService, SubmissionConflictError, SubmissionRateLimitError } from "./publishing";
import { AccountMutationError } from "./account";
import type { ToshAccountDomainService } from "./account";
import type { ToshAccountIdentityProvider, ToshAccountIdentity } from "./account-authorization";
import { PublisherDashboardService } from "./publisher-dashboard";
import { WithdrawalBoundaryError } from "./withdrawal-boundary";

export type MarketplaceAuthorizationDecision =
  | { authorized: true; actorID: ID; publisherID: ID }
  | { authorized: false; status: 401 | 403; message: string };
export interface MarketplaceEconomyServices {
  identityProvider: ToshAccountIdentityProvider;
  accounts: ToshAccountDomainService;
  dashboard: PublisherDashboardService;
}

export interface MarketplaceAuthorizer {
  authorize(request: Request, publisherID: ID): Promise<MarketplaceAuthorizationDecision>;
}

export interface SubmissionJSONBody {
  productID: string;
  componentID: string;
  version: string;
  releaseNotes: string;
  files: readonly { path: string; base64: string }[];
}

const MAX_JSON_BYTES = 100 * 1024 * 1024;

class RequestBodyTooLargeError extends Error {
  public constructor() {
    super("Request body is too large.");
  }
}

function json(value: unknown, status = 200, privateResponse = false): Response {
  return Response.json(value, {
    status,
    headers: {
      "cache-control": privateResponse ? "no-store" : status === 200 ? "public, max-age=30" : "no-store",
      "x-tosh-marketplace-api": "v1",
    },
  });
}

function privateJSON(value: unknown, status = 200): Response {
  return json(value, status, true);
}

function errorCode(status: number): string {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 413) return "request_too_large";
  if (status === 422) return "validation_failed";
  if (status === 429) return "rate_limited";
  if (status === 503) return "provider_unavailable";
  return "request_failed";
}

function errorResponse(status: number, message: string, code = errorCode(status)): Response {
  return json({ error: { code, message } }, status, status === 401 || status === 403 || status === 409 || status === 422 || status === 503);
}

function decodeBase64(value: string): Uint8Array | undefined {
  if (value.length % 4 !== 0 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) return undefined;
  try {
    const decoded = atob(value);
    if (btoa(decoded) !== value) return undefined;
    return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
  } catch {
    return undefined;
  }
}

async function readJSON(request: Request): Promise<unknown> {
  const contentLength = request.headers.get("content-length");
  const declaredLength = contentLength === null ? undefined : Number(contentLength);
  if (declaredLength !== undefined && Number.isFinite(declaredLength) && declaredLength > MAX_JSON_BYTES) throw new RequestBodyTooLargeError();
  if (!request.body) return undefined;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.byteLength > MAX_JSON_BYTES) throw new RequestBodyTooLargeError();
      chunks.push(value);
      length += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error("Request body is not valid JSON.");
  }
}

function requestQuery(url: URL): CatalogQuery {
  const page = Number(url.searchParams.get("page") ?? "1");
  const pageSize = Number(url.searchParams.get("pageSize") ?? "24");
  const hostIDs = [...new Set(url.searchParams.getAll("hostID").map((hostID) => hostID.trim()).filter(Boolean))];
  return {
    text: url.searchParams.get("q") ?? undefined,
    hostID: hostIDs[0],
    hostIDs: hostIDs.length > 0 ? hostIDs : undefined,
    page: Number.isFinite(page) ? page : 1,
    pageSize: Number.isFinite(pageSize) ? pageSize : 24,
  };
}

function fileBody(body: unknown): { productID: string; componentID: string; version: string; releaseNotes: string; files: PackageFile[] } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new Error("Submission body must be an object.");
  const candidate = body as Partial<SubmissionJSONBody>;
  if (typeof candidate.productID !== "string" || typeof candidate.componentID !== "string" || typeof candidate.version !== "string" || typeof candidate.releaseNotes !== "string" || !Array.isArray(candidate.files)) {
    throw new Error("Submission requires productID, componentID, version, releaseNotes, and files.");
  }
  const files: PackageFile[] = [];
  for (const file of candidate.files) {
    if (typeof file !== "object" || file === null || typeof file.path !== "string" || typeof file.base64 !== "string") throw new Error("Every submission file requires path and base64.");
    const data = decodeBase64(file.base64);
    if (!data) throw new Error("Invalid base64 package file.");
    files.push({ path: file.path, data });
  }
  return { productID: candidate.productID, componentID: candidate.componentID, version: candidate.version, releaseNotes: candidate.releaseNotes, files };
}
function recordBody(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("Request body must be an object.");
  return value as Record<string, unknown>;
}

function bodyString(body: Record<string, unknown>, key: string, fallback = ""): string {
  return typeof body[key] === "string" ? body[key] as string : fallback;
}

function bodyStringList(body: Record<string, unknown>, key: string): readonly string[] {
  return Array.isArray(body[key]) ? body[key].filter((value): value is string => typeof value === "string") : [];
}

function idempotencyKey(request: Request): string {
  const key = request.headers.get("idempotency-key")?.trim();
  if (!key) throw new AccountMutationError(400, "An Idempotency-Key header is required for this mutation.", "idempotency_required");
  if (key.length > 200) throw new AccountMutationError(400, "The Idempotency-Key header is too long.", "idempotency_invalid");
  return key;
}

function responseForError(error: unknown): Response {
  if (error instanceof RequestBodyTooLargeError) return errorResponse(413, error.message);
  if (error instanceof SubmissionConflictError) return errorResponse(409, error.message);
  if (error instanceof SubmissionRateLimitError) return errorResponse(429, error.message);
  if (error instanceof AccountMutationError || error instanceof WithdrawalBoundaryError) return errorResponse(error.status, error.message, error.code);
  const message = error instanceof Error ? error.message : "Marketplace request failed.";
  if (message === "Publisher account is not active." || message === "Developer Mode must be enabled for publishing." || message === "Publisher terms must be accepted before publishing.") {
    return errorResponse(403, message);
  }
  return errorResponse(400, message);
}

function publisherProfileInput(body: Record<string, unknown>) {
  return {
    namespace: bodyString(body, "namespace"),
    displayName: bodyString(body, "displayName"),
    supportContact: bodyString(body, "supportContact"),
    supportURL: bodyString(body, "supportURL"),
    sourceRepositoryURL: bodyString(body, "sourceRepositoryURL") || undefined,
    licenseIdentifier: bodyString(body, "licenseIdentifier"),
    licenseURL: bodyString(body, "licenseURL") || undefined,
    privacyPolicyURL: bodyString(body, "privacyPolicyURL") || undefined,
    termsVersion: bodyString(body, "termsVersion"),
    termsAccepted: body.termsAccepted === true,
    signingEnrollmentReference: bodyString(body, "signingEnrollmentReference") || undefined,
    selfDeclaredCountry: bodyString(body, "selfDeclaredCountry") || undefined,
    preferredPayoutCurrency: bodyString(body, "preferredPayoutCurrency") || undefined,
  };
}

async function accountResponse(economy: MarketplaceEconomyServices, identity: ToshAccountIdentity | undefined) {
  if (!identity) throw new AccountMutationError(401, "Authentication is required for this route.", "unauthorized");
  return {
    account: await economy.accounts.getAccountProjection(identity),
    publisher: await economy.accounts.getPublisherProjection(identity),
  };
}

export function createMarketplaceHandler(
  catalog: CatalogService,
  publishing: PublishingService,
  authorizer: MarketplaceAuthorizer,
  economy?: MarketplaceEconomyServices,
): (request: Request) => Promise<Response> {
  return async (request) => {
    try {
      const url = new URL(request.url);
      const segments = url.pathname.split("/").filter(Boolean).map((segment) => decodeURIComponent(segment));
      if (economy && segments[0] === "v1" && segments[1] === "account") {
        const identity = await economy.identityProvider.authenticate(request);
        if (!identity) return errorResponse(401, "Authentication is required for this route.", "unauthorized");
        if (request.method === "GET" && !segments[2]) return privateJSON(await accountResponse(economy, identity));
        if (request.method === "GET" && segments[2] === "developer-status") return privateJSON(await accountResponse(economy, identity));
        if (request.method === "POST" && segments[2] === "developer-status") {
          const body = recordBody(await readJSON(request));
          const key = idempotencyKey(request);
          const result = bodyString(body, "action") === "disable"
            ? await economy.accounts.disableDeveloperStatus(identity, key)
            : await economy.accounts.enableDeveloperStatus(identity, publisherProfileInput(body), key);
          return privateJSON(result);
        }
        if (request.method === "GET" && segments[2] === "publisher") return privateJSON(await accountResponse(economy, identity));
        if (request.method === "POST" && segments[2] === "publisher") {
          const result = await economy.accounts.enableDeveloperStatus(identity, publisherProfileInput(recordBody(await readJSON(request))), idempotencyKey(request));
          return privateJSON(result);
        }
        if (request.method === "PUT" && segments[2] === "publisher") {
          const result = await economy.accounts.updatePublisherProfile(identity, publisherProfileInput(recordBody(await readJSON(request))), idempotencyKey(request));
          return privateJSON(result);
        }
        if (request.method === "GET" && segments[2] === "availability") {
          const current = await accountResponse(economy, identity);
          if (!current.publisher?.publisherID) return privateJSON({ providerState: "local-preview", countryAvailable: false, currencyAvailable: false, safeMessage: "Add a publisher profile before checking withdrawal availability." });
          return privateJSON(await economy.dashboard.getWithdrawal(identity, current.publisher.publisherID));
        }
        if (request.method === "POST" && segments[2] === "merge") {
          const body = recordBody(await readJSON(request));
          return privateJSON(await economy.accounts.requestMerge(identity, bodyString(body, "targetAccountID")));
        }
        if (request.method === "POST" && segments[2] === "transfer") {
          const body = recordBody(await readJSON(request));
          return privateJSON(await economy.accounts.requestTransfer(identity, bodyString(body, "targetAccountID")));
        }
        if (request.method === "DELETE" && !segments[2]) return privateJSON(await economy.accounts.removeAccount(identity, idempotencyKey(request)));
        if (request.method === "GET" && segments[2] === "audit") return privateJSON(await economy.accounts.listAuditEvents(identity.accountID, identity.publisherID));
        return errorResponse(404, "Route not found.");
      }
      if (request.method === "GET" && segments[0] === "v1" && segments[1] === "catalog" && segments[2] === "products") return json(await catalog.search(requestQuery(url)));
      if (request.method === "GET" && segments[0] === "v1" && segments[1] === "products" && segments[2]) {
        const product = await catalog.getProduct(segments[2], url.searchParams.get("hostID") ?? undefined);
        return product ? json(product) : errorResponse(404, "Product not found.");
      }
      if (request.method === "GET" && segments[0] === "v1" && segments[1] === "hosts") return json(await catalog.listHosts());
      if (economy && segments[0] === "v1" && segments[1] === "publishers" && segments[2] && ["dashboard", "earnings", "statements", "withdrawal", "withdrawals", "settings"].includes(segments[3] ?? "")) {
        const identity = await economy.identityProvider.authenticate(request);
        if (!identity) return errorResponse(401, "Authentication is required for this route.", "unauthorized");
        const publisherID = segments[2];
        if (segments[3] === "dashboard" && request.method === "GET") return privateJSON(await economy.dashboard.getDashboard(identity, publisherID));
        if (segments[3] === "earnings" && request.method === "GET") return privateJSON(await economy.dashboard.getEarnings(identity, publisherID));
        if (segments[3] === "settings" && request.method === "GET") return privateJSON(await accountResponse(economy, identity));
        if ((segments[3] === "withdrawal" || segments[3] === "withdrawals") && request.method === "GET") return privateJSON(await economy.dashboard.getWithdrawal(identity, publisherID));
        if ((segments[3] === "withdrawal" || segments[3] === "withdrawals") && request.method === "POST") {
          const body = recordBody(await readJSON(request));
          const amountCents = Number(body.amountCents);
          const result = await economy.dashboard.requestWithdrawal(identity, {
            publisherID,
            amountCents,
            currency: bodyString(body, "currency"),
            country: bodyString(body, "country"),
            includedPeriodIDs: bodyStringList(body, "includedPeriodIDs"),
            adjustmentCents: Number(body.adjustmentCents ?? 0),
            idempotencyKey: idempotencyKey(request),
          });
          return privateJSON(result, 202);
        }
        if (segments[3] === "statements" && request.method === "GET" && segments[4]) {
          const statement = await economy.dashboard.getStatement(identity, publisherID, segments[4]);
          if (!statement) return errorResponse(404, "Statement not found.");
          if (url.searchParams.get("format") === "download") {
            const lines = [`Statement ${statement.id}`, `Period ${statement.periodStart} — ${statement.periodEnd}`, `Plan ${statement.plan}`, `Policy ${statement.policyVersion}`, ...statement.allocationLines.map((line) => `${line.productID} ${line.allocationCents} ${statement.currency}`), `Reserve ${statement.reserveCents}`, `Adjustment ${statement.adjustmentCents}`];
            return new Response(lines.join("\n"), { headers: { "cache-control": "no-store", "content-type": "text/plain; charset=utf-8", "x-tosh-marketplace-api": "v1" } });
          }
          return privateJSON(statement);
        }
        if (segments[3] === "statements" && request.method === "GET") return privateJSON(await economy.dashboard.listStatements(identity, publisherID));
      }
      if (segments[0] !== "v1" || segments[1] !== "publishers" || !segments[2]) return errorResponse(404, "Route not found.");
      const decision = await authorizer.authorize(request, segments[2]);
      if (!decision.authorized) return errorResponse(decision.status, decision.message);
      if (request.method === "POST" && segments[3] === "submissions") {
        const body = fileBody(await readJSON(request));
        const result = await publishing.submit({ ...body, actorID: decision.actorID, publisherID: decision.publisherID });
        return json({ submission: result.submission, validation: result.validation }, result.submission.status === "rejected" ? 422 : 202);
      }
      return errorResponse(404, "Route not found.");
    } catch (error) {
      return responseForError(error);
    }
  };
}

export function createMarketplaceServer(
  catalog: CatalogService,
  publishing: PublishingService,
  authorizer: MarketplaceAuthorizer,
  port: number,
  economy?: MarketplaceEconomyServices,
): ReturnType<typeof Bun.serve> {
  return Bun.serve({ port, fetch: createMarketplaceHandler(catalog, publishing, authorizer, economy) });
}

export function createMarketplaceServices(store: MarketplaceStore, artifacts: ArtifactStore, reviewers: ConstructorParameters<typeof PublishingService>[2]) {
  return {
    catalog: new CatalogService(store),
    publishing: new PublishingService(store, artifacts, reviewers),
  };
}
