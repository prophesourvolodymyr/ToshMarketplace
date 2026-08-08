import { describe, expect, test } from "bun:test";
import { AccountNamespaceConflictError, ToshAccountDomainService } from "./account";
import type { ToshAccountIdentity, ToshAccountIdentityProvider } from "./account-authorization";
import { createMarketplaceHandler } from "./http";
import { MemoryEarningsProjectionProvider } from "./earnings-projections";
import { createMarketplaceWebFixture } from "./web/dev-fixture";
import { MemoryMarketplaceStore } from "./storage";
import { MemoryWithdrawalBoundary } from "./withdrawal-boundary";

const fixtureProfile = {
  namespace: "field-guide",
  displayName: "Field Guide Studio",
  supportContact: "support@field-guide.example",
  supportURL: "https://field-guide.example/support",
  sourceRepositoryURL: "https://github.com/tosh-company/public-field-guide",
  licenseIdentifier: "MIT",
  licenseURL: "https://spdx.org/licenses/MIT.html",
  termsVersion: "publisher-terms-2026-01",
  termsAccepted: true,
  signingEnrollmentReference: "fixture-signing-enrollment",
  selfDeclaredCountry: "US",
  preferredPayoutCurrency: "USD",
};

async function json(response: Response): Promise<Record<string, unknown>> {
  return response.json() as Promise<Record<string, unknown>>;
}

describe("F05 account and publisher dashboard boundaries", () => {
  test("keeps public discovery anonymous and private routes authenticated with no-store responses", async () => {
    const fixture = await createMarketplaceWebFixture();
    const handler = createMarketplaceHandler(fixture.catalog, fixture.publishing, fixture.authorizer, fixture.economy);
    const publicResponse = await handler(new Request("https://marketplace.test/v1/catalog/products"));
    expect(publicResponse.status).toBe(200);
    expect((await json(publicResponse)).apiVersion).toBe("v1");

    const privateResponse = await handler(new Request("https://marketplace.test/v1/account"));
    expect(privateResponse.status).toBe(401);
    expect(privateResponse.headers.get("cache-control")).toBe("no-store");
    expect(JSON.stringify(await json(privateResponse))).not.toContain(fixture.accountToken);
  });

  test("projects account, product lifecycle, earnings, statements, and local withdrawal states", async () => {
    const fixture = await createMarketplaceWebFixture();
    const handler = createMarketplaceHandler(fixture.catalog, fixture.publishing, fixture.authorizer, fixture.economy);
    const headers = { authorization: `Bearer ${fixture.accountToken}` };
    const account = await json(await handler(new Request("https://marketplace.test/v1/account", { headers })));
    expect((account.account as Record<string, unknown>).developerStatus).toBe("enabled");
    expect((account.publisher as Record<string, unknown>).namespace).toBe("field-guide");

    const dashboard = await json(await handler(new Request("https://marketplace.test/v1/publishers/publisher.field-guide/dashboard", { headers })));
    expect(dashboard.providerState).toBe("local-preview");
    expect((dashboard.products as readonly Record<string, unknown>[])[0]?.lifecycle).toBe("published");
    expect((dashboard.earnings as Record<string, unknown>).providerState).toBe("local-preview");
    expect((dashboard.statements as readonly unknown[]).length).toBe(1);
    expect((dashboard.withdrawal as Record<string, unknown>).request).toBeUndefined();

    const withdrawal = await handler(new Request("https://marketplace.test/v1/publishers/publisher.field-guide/withdrawal", {
      method: "POST",
      headers: { ...headers, "content-type": "application/json", "idempotency-key": "withdrawal-test-1" },
      body: JSON.stringify({ amountCents: 1000, includedPeriodIDs: ["period.tosh-plus.2026-07"], adjustmentCents: 0 }),
    }));
    expect(withdrawal.status).toBe(202);
    const withdrawalBody = await json(withdrawal);
    expect((withdrawalBody.request as Record<string, unknown>).status).toBe("onboarding-required");
    expect((withdrawalBody.request as Record<string, unknown>).localPreview).toBe(true);
    expect(JSON.stringify(withdrawalBody)).not.toContain("provider payload");

    const replay = await handler(new Request("https://marketplace.test/v1/publishers/publisher.field-guide/withdrawal", {
      method: "POST",
      headers: { ...headers, "content-type": "application/json", "idempotency-key": "withdrawal-test-1" },
      body: JSON.stringify({ amountCents: 1000, includedPeriodIDs: ["period.tosh-plus.2026-07"], adjustmentCents: 0 }),
    }));
    expect(await json(replay)).toEqual(withdrawalBody);
  });

  test("replays account mutations without duplicate audit events and rejects namespace ownership conflicts", async () => {
    const fixture = await createMarketplaceWebFixture();
    const handler = createMarketplaceHandler(fixture.catalog, fixture.publishing, fixture.authorizer, fixture.economy);
    const headers = { authorization: `Bearer ${fixture.accountToken}`, "content-type": "application/json", "idempotency-key": "disable-test-1" };
    const first = await handler(new Request("https://marketplace.test/v1/account/developer-status", { method: "POST", headers, body: JSON.stringify({ action: "disable" }) }));
    const second = await handler(new Request("https://marketplace.test/v1/account/developer-status", { method: "POST", headers, body: JSON.stringify({ action: "disable" }) }));
    expect(await json(second)).toEqual(await json(first));
    expect((await fixture.store.listAccountAuditEvents("account.field-guide")).filter((event) => event.action === "developer-status.disabled")).toHaveLength(1);

    const store = new MemoryMarketplaceStore();
    const identityA: ToshAccountIdentity = { accountID: "account.a", publisherID: "publisher.field-guide" };
    const identityB: ToshAccountIdentity = { accountID: "account.b", publisherID: "publisher.field-guide" };
    const identityProvider: ToshAccountIdentityProvider = { authenticate: async () => identityA };
    const accounts = new ToshAccountDomainService(store, identityProvider, () => new Date("2026-08-01T00:00:00.000Z"));
    await accounts.enableDeveloperStatus(identityA, fixtureProfile, "enable-a");
    await expect(accounts.enableDeveloperStatus(identityB, { ...fixtureProfile, displayName: "Another Studio" }, "enable-b")).rejects.toBeInstanceOf(AccountNamespaceConflictError);
  });

  test("keeps withdrawal availability explicit when country or currency is not declared", async () => {
    const store = new MemoryMarketplaceStore();
    const earnings = new MemoryEarningsProjectionProvider();
    const boundary = new MemoryWithdrawalBoundary(store, () => new Date("2026-08-01T00:00:00.000Z"));
    const overview = await earnings.getOverview("publisher.no-country");
    const projection = await boundary.getProjection("publisher.no-country", undefined, undefined, overview);
    expect(projection.availability.countryAvailable).toBe(false);
    expect(projection.availability.currencyAvailable).toBe(false);
    expect(projection.availability.payoutCapability).toBe("unavailable");
    await expect(boundary.request({ publisherID: "publisher.no-country", actorID: "account.no-country", amountCents: 1, currency: "", country: "", includedPeriodIDs: [], adjustmentCents: 0, idempotencyKey: "no-country-1" }, overview)).rejects.toThrow("country");
  });
});
