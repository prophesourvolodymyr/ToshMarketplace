import { describe, expect, test } from "bun:test";

import { COMPATIBILITY_LINE, MARKETPLACE_UPDATES, PRODUCT_LABELS, productPresentation } from "./marketplace-presentation";
import {
  ACCOUNT_STORAGE_KEY,
  TEST_ACCOUNTS,
  TEST_ACCOUNT_NOTE,
  accessChip,
  accessLabel,
  availableUpdates,
  compareVersions,
  findTestAccount,
  installPreviewOutcome,
  libraryItem,
  libraryOf,
  readStoredAccount,
  sessionAccountStorage,
  updateCount,
  writeStoredAccount,
  type AccountStorage,
  type TestAccount,
} from "./test-accounts";

function memoryStorage(initial: Record<string, string> = {}): AccountStorage & { values: Map<string, string> } {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  };
}

const ava = findTestAccount("test.ava") as TestAccount;
const max = findTestAccount("test.max") as TestAccount;
const nova = findTestAccount("test.nova") as TestAccount;

describe("test accounts", () => {
  test("define exactly the three spec accounts with no passwords or network fields", () => {
    expect(TEST_ACCOUNTS.map((account) => [account.id, account.displayName, account.email, account.initials, account.plan])).toEqual([
      ["test.ava", "Ava Test", "ava@tosh.test", "AT", "Tosh Free"],
      ["test.max", "Max Test", "max@tosh.test", "MT", "Tosh+"],
      ["test.nova", "Nova Test", "nova@tosh.test", "NT", "Tosh++"],
    ]);
    expect(ava.developer).toBeUndefined();
    expect(max.developer).toBeUndefined();
    expect(nova.developer).toEqual({ publisherName: "Nova Test Studio" });
    expect(JSON.stringify(TEST_ACCOUNTS)).not.toMatch(/password|token|secret/i);
    expect(TEST_ACCOUNT_NOTE).toBe("Test accounts — local preview, no real sign-in.");
    expect(findTestAccount("test.unknown")).toBeUndefined();
    expect(findTestAccount(null)).toBeUndefined();
  });

  test("give each account its own library and Updates count", () => {
    expect(libraryOf(ava).map((item) => `${item.name} ${item.installedVersion}`)).toEqual(["Focus Field Guide 1.1.0", "Weather Window 2.0.0"]);
    expect(libraryOf(max).map((item) => `${item.name} ${item.installedVersion}`)).toEqual(["Focus Field Guide 1.2.0", "Weather Window 2.0.0", "Quiet Timer 1.0.3"]);
    expect(libraryOf(nova).map((item) => `${item.name} ${item.installedVersion}`)).toEqual(["Focus Field Guide 1.1.0", "Weather Window 2.0.0", "Quiet Timer 1.0.2", "Glance Notes 0.9.2"]);
    expect([updateCount(ava), updateCount(max), updateCount(nova)]).toEqual([2, 1, 3]);
    expect(updateCount(undefined)).toBe(0);
    expect(libraryOf(undefined)).toEqual([]);
    expect(availableUpdates(nova).map((item) => `${item.name} ${item.installedVersion}→${item.latestVersion}`)).toEqual([
      "Focus Field Guide 1.1.0→1.2.0",
      "Weather Window 2.0.0→2.0.1",
      "Quiet Timer 1.0.2→1.0.3",
    ]);
    expect(libraryItem(max, "product.quiet-timer")?.updateAvailable).toBe(false);
    expect(libraryItem(ava, "product.quiet-timer")).toBeUndefined();
  });

  test("compare dotted versions numerically", () => {
    expect(compareVersions("1.0.2", "1.0.3")).toBe(-1);
    expect(compareVersions("1.10.0", "1.9.9")).toBe(1);
    expect(compareVersions("2.0", "2.0.0")).toBe(0);
  });
});

describe("catalog presentation data", () => {
  test("lists the four fixed products with ratings, categories, versions, and access", () => {
    const summary = Object.keys(PRODUCT_LABELS).map((id) => {
      const presentation = productPresentation(id);
      return [id, PRODUCT_LABELS[id]?.name, presentation.categories.join("+"), presentation.latestVersion, `${presentation.rating.score} (${presentation.rating.reviewCount})`, presentation.access];
    });
    expect(summary).toEqual([
      ["product.focus-field-guide", "Focus Field Guide", "work+create", "1.2.0", "4.8 (128)", "free"],
      ["product.weather-window", "Weather Window", "play+work", "2.0.1", "4.6 (94)", "free"],
      ["product.quiet-timer", "Quiet Timer", "work+play", "1.0.3", "4.7 (61)", "plus"],
      ["product.glance-notes", "Glance Notes", "create+develop", "0.9.2", "4.9 (37)", "premium"],
    ]);
    for (const id of Object.keys(PRODUCT_LABELS)) {
      const presentation = productPresentation(id);
      expect(presentation.screenshots).toHaveLength(4);
      expect(presentation.reviews).toHaveLength(2);
      expect(Object.values(presentation.rating.distribution).reduce((sum, count) => sum + count, 0)).toBe(presentation.rating.reviewCount);
      expect(MARKETPLACE_UPDATES.some((update) => update.productID === id && update.version === presentation.latestVersion)).toBe(true);
    }
    expect(COMPATIBILITY_LINE).toBe("Works with NotchinTosh and Clippytosh preview hosts.");
    expect([accessLabel("free"), accessLabel("plus"), accessLabel("premium")]).toEqual(["Free app", "Needs Tosh+", "Premium: needs Tosh++"]);
    expect([accessChip("free"), accessChip("plus"), accessChip("premium")]).toEqual(["Free app", "Tosh+", "Tosh++"]);
  });
});

describe("entitlement copy on install previews", () => {
  test("asks signed-out visitors to sign in", () => {
    for (const access of ["free", "plus", "premium"] as const) {
      expect(installPreviewOutcome(undefined, access)).toEqual({ kind: "sign-in", message: "Sign in to install. Nothing was installed." });
    }
  });

  test("allows free apps for every account and labels the exact requirement otherwise", () => {
    for (const account of [ava, max, nova]) {
      expect(installPreviewOutcome(account, "free")).toEqual({ kind: "allowed", message: "Install preview — nothing was installed." });
    }
    expect(installPreviewOutcome(ava, "plus")).toEqual({ kind: "blocked", message: "Install preview — requires Tosh+ (your plan: Tosh Free). Nothing was installed." });
    expect(installPreviewOutcome(max, "plus").kind).toBe("allowed");
    expect(installPreviewOutcome(nova, "plus").kind).toBe("allowed");
    expect(installPreviewOutcome(ava, "premium")).toEqual({ kind: "blocked", message: "Install preview — requires Tosh++ (your plan: Tosh Free). Nothing was installed." });
    expect(installPreviewOutcome(max, "premium")).toEqual({ kind: "blocked", message: "Install preview — requires Tosh++ (your plan: Tosh+). Nothing was installed." });
    expect(installPreviewOutcome(nova, "premium")).toEqual({ kind: "allowed", message: "Install preview — nothing was installed." });
  });
});

describe("account persistence for the tab session", () => {
  test("round-trips the chosen account and clears it on sign out", () => {
    const storage = memoryStorage();
    expect(readStoredAccount(storage)).toBeUndefined();
    writeStoredAccount(storage, max);
    expect(storage.values.get(ACCOUNT_STORAGE_KEY)).toBe("test.max");
    expect(readStoredAccount(storage)?.id).toBe("test.max");
    writeStoredAccount(storage, nova);
    expect(readStoredAccount(storage)?.id).toBe("test.nova");
    writeStoredAccount(storage, undefined);
    expect(storage.values.has(ACCOUNT_STORAGE_KEY)).toBe(false);
    expect(readStoredAccount(storage)).toBeUndefined();
  });

  test("ignores unknown stored values and tolerates unavailable or throwing storage", () => {
    expect(readStoredAccount(memoryStorage({ [ACCOUNT_STORAGE_KEY]: "test.mallory" }))).toBeUndefined();
    const throwing: AccountStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readStoredAccount(throwing)).toBeUndefined();
    expect(() => writeStoredAccount(throwing, ava)).not.toThrow();
    expect(() => writeStoredAccount(undefined, ava)).not.toThrow();
    expect(readStoredAccount(undefined)).toBeUndefined();
    expect(sessionAccountStorage(undefined)).toBeUndefined();
    const blocked = { get sessionStorage(): Storage { throw new Error("denied"); } };
    expect(sessionAccountStorage(blocked as unknown as Pick<Window, "sessionStorage">)).toBeUndefined();
  });
});
