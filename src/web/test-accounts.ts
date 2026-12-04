import {
  FOCUS_PRODUCT_ID,
  NOTES_PRODUCT_ID,
  TIMER_PRODUCT_ID,
  WEATHER_PRODUCT_ID,
  productLabel,
  productPresentation,
  type ProductAccess,
} from "./marketplace-presentation";

export type TestAccountID = "test.ava" | "test.max" | "test.nova";
export type TestAccountPlan = "Tosh Free" | "Tosh+" | "Tosh++";

export interface LibraryEntry {
  productID: string;
  installedVersion: string;
}

export interface TestAccount {
  id: TestAccountID;
  displayName: string;
  email: string;
  initials: string;
  plan: TestAccountPlan;
  planRank: 0 | 1 | 2;
  developer?: { publisherName: string };
  library: readonly LibraryEntry[];
}

export interface LibraryItem {
  productID: string;
  name: string;
  icon: string;
  installedVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
}

export type InstallPreviewOutcome =
  | { kind: "sign-in"; message: string }
  | { kind: "allowed"; message: string }
  | { kind: "blocked"; message: string };

export interface AccountStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const TEST_ACCOUNT_NOTE = "Test accounts — local preview, no real sign-in.";
export const SIGNED_OUT_PLAN_LABEL = "Public browsing";
export const ACCOUNT_STORAGE_KEY = "tosh.marketplace.test-account";

export const TEST_ACCOUNTS: readonly TestAccount[] = [
  {
    id: "test.ava",
    displayName: "Ava Test",
    email: "ava@tosh.test",
    initials: "AT",
    plan: "Tosh Free",
    planRank: 0,
    library: [
      { productID: FOCUS_PRODUCT_ID, installedVersion: "1.1.0" },
      { productID: WEATHER_PRODUCT_ID, installedVersion: "2.0.0" },
    ],
  },
  {
    id: "test.max",
    displayName: "Max Test",
    email: "max@tosh.test",
    initials: "MT",
    plan: "Tosh+",
    planRank: 1,
    library: [
      { productID: FOCUS_PRODUCT_ID, installedVersion: "1.2.0" },
      { productID: WEATHER_PRODUCT_ID, installedVersion: "2.0.0" },
      { productID: TIMER_PRODUCT_ID, installedVersion: "1.0.3" },
    ],
  },
  {
    id: "test.nova",
    displayName: "Nova Test",
    email: "nova@tosh.test",
    initials: "NT",
    plan: "Tosh++",
    planRank: 2,
    developer: { publisherName: "Nova Test Studio" },
    library: [
      { productID: FOCUS_PRODUCT_ID, installedVersion: "1.1.0" },
      { productID: WEATHER_PRODUCT_ID, installedVersion: "2.0.0" },
      { productID: TIMER_PRODUCT_ID, installedVersion: "1.0.2" },
      { productID: NOTES_PRODUCT_ID, installedVersion: "0.9.2" },
    ],
  },
];

export function findTestAccount(id: string | null | undefined): TestAccount | undefined {
  return TEST_ACCOUNTS.find((account) => account.id === id);
}

export function compareVersions(left: string, right: string): number {
  const leftParts = left.split(".").map((part) => Number.parseInt(part, 10) || 0);
  const rightParts = right.split(".").map((part) => Number.parseInt(part, 10) || 0);
  for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index += 1) {
    const difference = (leftParts[index] ?? 0) - (rightParts[index] ?? 0);
    if (difference !== 0) return difference < 0 ? -1 : 1;
  }
  return 0;
}

export function libraryOf(account: TestAccount | undefined): readonly LibraryItem[] {
  if (!account) return [];
  return account.library.map((entry) => {
    const label = productLabel(entry.productID);
    const latestVersion = productPresentation(entry.productID).latestVersion;
    return {
      productID: entry.productID,
      name: label.name,
      icon: label.icon,
      installedVersion: entry.installedVersion,
      latestVersion,
      updateAvailable: compareVersions(entry.installedVersion, latestVersion) < 0,
    };
  });
}

export function libraryItem(account: TestAccount | undefined, productID: string): LibraryItem | undefined {
  return libraryOf(account).find((item) => item.productID === productID);
}

export function availableUpdates(account: TestAccount | undefined): readonly LibraryItem[] {
  return libraryOf(account).filter((item) => item.updateAvailable);
}

export function updateCount(account: TestAccount | undefined): number {
  return availableUpdates(account).length;
}

export function accessLabel(access: ProductAccess): string {
  switch (access) {
  case "free":
    return "Free app";
  case "plus":
    return "Needs Tosh+";
  case "premium":
    return "Premium: needs Tosh++";
  }
}

export function accessChip(access: ProductAccess): string {
  switch (access) {
  case "free":
    return "Free app";
  case "plus":
    return "Tosh+";
  case "premium":
    return "Tosh++";
  }
}

export function installPreviewOutcome(account: TestAccount | undefined, access: ProductAccess): InstallPreviewOutcome {
  if (!account) return { kind: "sign-in", message: "Sign in to install. Nothing was installed." };
  if (access === "plus" && account.planRank < 1) {
    return { kind: "blocked", message: `Install preview — requires Tosh+ (your plan: ${account.plan}). Nothing was installed.` };
  }
  if (access === "premium" && account.planRank < 2) {
    return { kind: "blocked", message: `Install preview — requires Tosh++ (your plan: ${account.plan}). Nothing was installed.` };
  }
  return { kind: "allowed", message: "Install preview — nothing was installed." };
}

export function readStoredAccount(storage: AccountStorage | undefined): TestAccount | undefined {
  try {
    return findTestAccount(storage?.getItem(ACCOUNT_STORAGE_KEY));
  } catch {
    return undefined;
  }
}

export function writeStoredAccount(storage: AccountStorage | undefined, account: TestAccount | undefined): void {
  try {
    if (account) storage?.setItem(ACCOUNT_STORAGE_KEY, account.id);
    else storage?.removeItem(ACCOUNT_STORAGE_KEY);
  } catch {
    return;
  }
}

export function sessionAccountStorage(browserWindow: Pick<Window, "sessionStorage"> | undefined): AccountStorage | undefined {
  try {
    return browserWindow?.sessionStorage;
  } catch {
    return undefined;
  }
}
