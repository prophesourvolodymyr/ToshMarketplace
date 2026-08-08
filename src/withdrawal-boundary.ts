import type {
  EarningsOverviewProjection,
  ID,
  WithdrawalAvailabilityProjection,
  WithdrawalProjection,
  WithdrawalRequestProjection,
  WithdrawalStatus,
} from "./domain";
import { nowISO } from "./domain";
import { storageIdempotencyID, type MarketplaceStore } from "./storage";

export interface WithdrawalRequestInput {
  publisherID: ID;
  actorID: ID;
  amountCents: number;
  currency: string;
  country: string;
  includedPeriodIDs: readonly ID[];
  adjustmentCents: number;
  idempotencyKey: string;
}

export interface WithdrawalBoundary {
  getProjection(publisherID: ID, country?: string, currency?: string, earnings?: EarningsOverviewProjection): Promise<WithdrawalProjection>;
  request(input: WithdrawalRequestInput, earnings: EarningsOverviewProjection): Promise<WithdrawalProjection>;
}

export class WithdrawalBoundaryError extends Error {
  public constructor(public readonly status: 400 | 403 | 409 | 422 | 503, message: string, public readonly code = "withdrawal_failed") {
    super(message);
    this.name = "WithdrawalBoundaryError";
  }
}

function safeCountry(country: string | undefined): string {
  return country?.trim().toUpperCase() || "";
}

function safeCurrency(currency: string | undefined): string {
  return currency?.trim().toUpperCase() || "";
}

function availability(country: string, currency: string): WithdrawalAvailabilityProjection {
  const countryAvailable = ["US", "CA", "GB", "AU", "DE", "FR"].includes(country);
  const currencyAvailable = ["USD", "CAD", "GBP", "AUD", "EUR"].includes(currency);
  const payoutCapability = countryAvailable && currencyAvailable ? "verification-required" : "unavailable";
  const safeReason = !country ? "Declare a country before checking withdrawal availability." : !currency ? "Declare a payout currency before checking withdrawal availability." : !countryAvailable ? "This destination is not available in the local payout preview." : !currencyAvailable ? "This currency is not available for the selected destination in the local payout preview." : "Hosted verification is required before a real payout provider can be used.";
  return {
    providerState: "local-preview",
    stale: false,
    country,
    currency,
    countryAvailable,
    currencyAvailable,
    payoutCapability,
    safeReason,
    hostedOnboardingURL: countryAvailable && currencyAvailable ? "https://tosh.example/hosted-onboarding-boundary" : undefined,
  };
}

export class MemoryWithdrawalBoundary implements WithdrawalBoundary {
  private readonly requests = new Map<ID, WithdrawalRequestProjection>();

  public constructor(private readonly store: MarketplaceStore, private readonly clock: () => Date = () => new Date()) {}

  public async getProjection(publisherID: ID, country?: string, currency?: string, earnings?: EarningsOverviewProjection): Promise<WithdrawalProjection> {
    const existing = this.requests.get(publisherID);
    const safe = availability(safeCountry(country), safeCurrency(currency));
    const availableBalanceCents = earnings?.balance.availableCents ?? 0;
    if (!existing) return { providerState: "local-preview", stale: earnings?.stale ?? false, availability: safe, availableBalanceCents };
    return { providerState: "local-preview", stale: earnings?.stale ?? false, availability: safe, availableBalanceCents, request: structuredClone(existing) };
  }

  public async request(input: WithdrawalRequestInput, earnings: EarningsOverviewProjection): Promise<WithdrawalProjection> {
    const safeCountryValue = safeCountry(input.country);
    const safeCurrencyValue = safeCurrency(input.currency);
    const safeAvailability = availability(safeCountryValue, safeCurrencyValue);
    const hashInput = { publisherID: input.publisherID, amountCents: input.amountCents, currency: safeCurrencyValue, country: safeCountryValue, includedPeriodIDs: [...input.includedPeriodIDs], adjustmentCents: input.adjustmentCents };
    const hashBytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(hashInput)));
    const requestHash = [...new Uint8Array(hashBytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    const existingIdempotency = await this.store.getIdempotency("publisher.withdrawal", input.idempotencyKey, input.actorID);
    if (existingIdempotency) {
      if (existingIdempotency.requestHash !== requestHash) throw new WithdrawalBoundaryError(409, "This idempotency key was already used for a different withdrawal request.", "idempotency_conflict");
      if (typeof existingIdempotency.result !== "object" || existingIdempotency.result === null) throw new WithdrawalBoundaryError(409, "The stored withdrawal result is unavailable.", "idempotency_conflict");
      return structuredClone(existingIdempotency.result as WithdrawalProjection);
    }
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) throw new WithdrawalBoundaryError(422, "Enter a withdrawal amount greater than zero.", "invalid_amount");
    if (input.amountCents > earnings.balance.availableCents) throw new WithdrawalBoundaryError(422, "The requested amount cannot exceed the available ledger balance.", "insufficient_balance");
    if (!safeAvailability.countryAvailable) throw new WithdrawalBoundaryError(422, "Withdrawal is unavailable for this country.", "country_unavailable");
    if (!safeAvailability.currencyAvailable) throw new WithdrawalBoundaryError(422, "Withdrawal is unavailable for this currency.", "currency_unavailable");
    const timestamp = nowISO(this.clock);
    const status: WithdrawalStatus = "onboarding-required";
    const request: WithdrawalRequestProjection = { id: `withdrawal.local.${input.publisherID}.${input.idempotencyKey}`, publisherID: input.publisherID, amountCents: input.amountCents, currency: safeCurrencyValue, status, requestedAt: timestamp, includedPeriodIDs: [...input.includedPeriodIDs], adjustmentCents: input.adjustmentCents, verificationRequired: true, frozen: true, localPreview: true, safeMessage: "Local preview only — no real payout or transfer was created. Continue through the external hosted onboarding boundary when a production provider is configured." };
    const projection: WithdrawalProjection = { providerState: "local-preview", stale: earnings.stale, availability: safeAvailability, availableBalanceCents: earnings.balance.availableCents, request };
    this.requests.set(input.publisherID, request);
    await this.store.saveIdempotency({ id: storageIdempotencyID("publisher.withdrawal", input.idempotencyKey, input.actorID), scope: "publisher.withdrawal", key: input.idempotencyKey, actorID: input.actorID, requestHash, result: projection, createdAt: timestamp });
    return structuredClone(projection);
  }
}