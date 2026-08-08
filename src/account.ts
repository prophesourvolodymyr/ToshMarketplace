import type {
  AccountAuditEvent,
  AccountLifecycleState,
  AccountReasonCategory,
  DeveloperStatusState,
  ID,
  ISODateString,
  Publisher,
  PublisherProfile,
  PublisherProjection,
  ToshAccountProjection,
  ToshAccountRecord,
} from "./domain";
import { nowISO } from "./domain";
import type { ToshAccountIdentity, ToshAccountIdentityProvider } from "./account-authorization";
import { NamespaceReservationConflictError, storageIdempotencyID, type MarketplaceStore } from "./storage";

export const CURRENT_PUBLISHER_TERMS_VERSION = "publisher-terms-2026-01";

export interface PublisherProfileInput {
  namespace: string;
  displayName: string;
  supportContact: string;
  supportURL: string;
  sourceRepositoryURL?: string;
  licenseIdentifier: string;
  licenseURL?: string;
  privacyPolicyURL?: string;
  termsVersion: string;
  termsAccepted: boolean;
  signingEnrollmentReference?: string;
  selfDeclaredCountry?: string;
  preferredPayoutCurrency?: string;
}

export interface AccountServiceResult {
  account: ToshAccountProjection;
  publisher?: PublisherProjection;
  developerStatus: DeveloperStatusState;
}

export class AccountMutationError extends Error {
  public constructor(public readonly status: 400 | 401 | 403 | 404 | 409 | 503, message: string, public readonly code = "request_failed") {
    super(message);
    this.name = "AccountMutationError";
  }
}

export class AccountNamespaceConflictError extends AccountMutationError {
  public constructor() {
    super(409, "That publisher namespace is already in use.", "namespace_conflict");
    this.name = "AccountNamespaceConflictError";
  }
}

export class AccountIdempotencyConflictError extends AccountMutationError {
  public constructor() {
    super(409, "This idempotency key was already used for a different request.", "idempotency_conflict");
    this.name = "AccountIdempotencyConflictError";
  }
}

export class AccountProviderUnavailableError extends AccountMutationError {
  public constructor() {
    super(503, "The Tosh account provider is unavailable. Your last safe state remains visible.", "provider_unavailable");
    this.name = "AccountProviderUnavailableError";
  }
}

export class AccountOwnershipError extends AccountMutationError {
  public constructor() {
    super(403, "The authenticated account cannot act for this publisher.", "forbidden");
    this.name = "AccountOwnershipError";
  }
}

function safeString(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

function validURL(value: string, field: string): void {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
  } catch {
    throw new AccountMutationError(400, `${field} must be a valid http or https URL.`, "validation_failed");
  }
}

function validateProfile(input: PublisherProfileInput, requireEnrollment: boolean): void {
  const namespace = input.namespace.trim();
  if (!/^[a-z][a-z0-9-]{2,31}$/.test(namespace)) throw new AccountMutationError(400, "Namespace must start with a letter and use 3–32 lowercase letters, numbers, or hyphens.", "validation_failed");
  if (input.displayName.trim().length < 2 || input.displayName.trim().length > 80) throw new AccountMutationError(400, "Display name must be between 2 and 80 characters.", "validation_failed");
  if (input.supportContact.trim().length < 3 || input.supportContact.trim().length > 160) throw new AccountMutationError(400, "Support contact is required and must be readable.", "validation_failed");
  validURL(input.supportURL, "Support URL");
  if (!input.licenseIdentifier.trim()) throw new AccountMutationError(400, "A source or license default is required.", "validation_failed");
  if (input.sourceRepositoryURL) validURL(input.sourceRepositoryURL, "Source repository URL");
  if (input.licenseURL) validURL(input.licenseURL, "License URL");
  if (input.privacyPolicyURL) validURL(input.privacyPolicyURL, "Privacy policy URL");
  if (input.termsVersion !== CURRENT_PUBLISHER_TERMS_VERSION || !input.termsAccepted) throw new AccountMutationError(400, "Accept the current publisher terms before enabling Developer Status.", "terms_required");
  if (requireEnrollment && !safeString(input.signingEnrollmentReference)) throw new AccountMutationError(400, "Complete signing enrollment before enabling public publishing.", "signing_enrollment_required");
  if (input.selfDeclaredCountry && !/^[A-Z]{2}$/.test(input.selfDeclaredCountry.trim())) throw new AccountMutationError(400, "Country must use a two-letter self-declared code.", "validation_failed");
  if (input.preferredPayoutCurrency && !/^[A-Z]{3}$/.test(input.preferredPayoutCurrency.trim())) throw new AccountMutationError(400, "Payout currency must use a three-letter self-declared code.", "validation_failed");
}

async function requestHash(value: unknown): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(value)));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function fixtureAccount(identity: ToshAccountIdentity, timestamp: ISODateString): ToshAccountRecord {
  return {
    id: identity.accountID,
    displayName: "Tosh account",
    lifecycle: "signed-in",
    developerStatus: "off",
    providerKind: "tosh",
    providerSubjectReference: `tosh-subject:${identity.accountID}`,
    providerAvailability: "available",
    publisherID: identity.publisherID,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export class ToshAccountDomainService {
  public constructor(
    private readonly store: MarketplaceStore,
    private readonly identityProvider: ToshAccountIdentityProvider,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  public async authenticate(request: Request): Promise<ToshAccountIdentity | undefined> {
    return this.identityProvider.authenticate(request);
  }

  public async ensureAccount(identity: ToshAccountIdentity): Promise<ToshAccountRecord> {
    const existing = await this.store.getAccount(identity.accountID);
    if (existing) return existing;
    const timestamp = nowISO(this.clock);
    const account = fixtureAccount(identity, timestamp);
    await this.store.saveAccount(account);
    return account;
  }

  public async getAccountProjection(identity: ToshAccountIdentity): Promise<ToshAccountProjection> {
    const account = await this.ensureAccount(identity);
    return this.projectAccount(account);
  }

  public async getPublisherProjection(identity: ToshAccountIdentity): Promise<PublisherProjection | undefined> {
    if (!identity.publisherID) return undefined;
    const account = await this.ensureAccount(identity);
    if (account.publisherID && account.publisherID !== identity.publisherID) throw new AccountOwnershipError();
    const publisher = await this.store.getPublisher(identity.publisherID);
    const profile = await this.store.getPublisherProfile(identity.publisherID);
    if (!publisher || !profile || profile.accountID !== identity.accountID) return undefined;
    return this.projectPublisher(account, publisher, profile);
  }

  public async enableDeveloperStatus(identity: ToshAccountIdentity, input: PublisherProfileInput, idempotencyKey: string): Promise<AccountServiceResult> {
    return this.store.transaction(async (store) => {
      const account = await this.ensureAccountIn(store, identity);
      const hash = await requestHash({ action: "enable-developer-status", input });
      const existing = await store.getIdempotency("account.developer-status", idempotencyKey, identity.accountID);
      if (existing) return this.replayResult(existing, hash);
      if (account.providerAvailability === "unavailable") throw new AccountProviderUnavailableError();
      if (account.lifecycle === "removed" || account.lifecycle === "suspended") throw new AccountMutationError(403, "This account cannot enable Developer Status.", "account_restricted");
      validateProfile(input, true);
      const namespace = input.namespace.trim();
      const publisherID = account.publisherID ?? `publisher.${namespace}`;
      const existingProfile = await store.getPublisherProfile(publisherID);
      if (existingProfile && existingProfile.accountID !== identity.accountID) throw new AccountNamespaceConflictError();
      try {
        await store.reservePublisherNamespace(namespace, {
          id: `namespace:${namespace}`,
          namespace,
          publisherID,
          accountID: identity.accountID,
          reservedAt: nowISO(this.clock),
        });
      } catch (error) {
        if (error instanceof NamespaceReservationConflictError) throw new AccountNamespaceConflictError();
        throw error;
      }
      const timestamp = nowISO(this.clock);
      const publisher = await this.savePublisherForEnable(store, identity, account, publisherID, input, timestamp);
      const profile: PublisherProfile = {
        id: `publisher-profile:${publisherID}`,
        publisherID,
        accountID: identity.accountID,
        namespace,
        displayName: input.displayName.trim(),
        supportContact: input.supportContact.trim(),
        supportURL: input.supportURL.trim(),
        sourceRepositoryURL: safeString(input.sourceRepositoryURL),
        licenseIdentifier: input.licenseIdentifier.trim(),
        licenseURL: safeString(input.licenseURL),
        privacyPolicyURL: safeString(input.privacyPolicyURL),
        termsVersion: input.termsVersion,
        termsAcceptedAt: timestamp,
        signingEnrollmentState: "enrolled",
        signingEnrollmentReference: safeString(input.signingEnrollmentReference),
        selfDeclaredCountry: safeString(input.selfDeclaredCountry),
        preferredPayoutCurrency: safeString(input.preferredPayoutCurrency),
        createdAt: existingProfile?.createdAt ?? timestamp,
        updatedAt: timestamp,
      };
      await store.savePublisherProfile(profile);
      const updatedAccount: ToshAccountRecord = { ...account, publisherID, developerStatus: "enabled", updatedAt: timestamp, displayName: input.displayName.trim() };
      await store.saveAccount(updatedAccount);
      await this.appendAudit(store, {
        accountID: identity.accountID,
        actorID: identity.accountID,
        publisherID,
        action: "developer-status.enabled",
        priorState: account.developerStatus,
        newState: "enabled",
        reasonCategory: "developer-status",
        termsVersion: input.termsVersion,
        createdAt: timestamp,
      });
      const result: AccountServiceResult = { account: this.projectAccount(updatedAccount), publisher: this.projectPublisher(updatedAccount, publisher, profile), developerStatus: "enabled" };
      await store.saveIdempotency({ id: storageIdempotencyID("account.developer-status", idempotencyKey, identity.accountID), scope: "account.developer-status", key: idempotencyKey, actorID: identity.accountID, requestHash: hash, result, createdAt: timestamp });
      return result;
    });
  }

  public async disableDeveloperStatus(identity: ToshAccountIdentity, idempotencyKey: string): Promise<AccountServiceResult> {
    return this.store.transaction(async (store) => {
      const account = await this.ensureAccountIn(store, identity);
      const hash = await requestHash({ action: "disable-developer-status" });
      const existing = await store.getIdempotency("account.developer-status", idempotencyKey, identity.accountID);
      if (existing) return this.replayResult(existing, hash);
      const timestamp = nowISO(this.clock);
      const updatedAccount: ToshAccountRecord = { ...account, developerStatus: "disabled-by-owner", updatedAt: timestamp };
      await store.saveAccount(updatedAccount);
      if (account.publisherID) {
        const publisher = await store.getPublisher(account.publisherID);
        if (publisher) await store.savePublisher({ ...publisher, developerModeEnabled: false, updatedAt: timestamp });
      }
      await this.appendAudit(store, { accountID: identity.accountID, actorID: identity.accountID, publisherID: account.publisherID, action: "developer-status.disabled", priorState: account.developerStatus, newState: "disabled-by-owner", reasonCategory: "developer-status", createdAt: timestamp });
      const publisher = account.publisherID ? await this.getPublisherProjectionFromStore(store, updatedAccount, account.publisherID) : undefined;
      const result: AccountServiceResult = { account: this.projectAccount(updatedAccount), publisher, developerStatus: "disabled-by-owner" };
      await store.saveIdempotency({ id: storageIdempotencyID("account.developer-status", idempotencyKey, identity.accountID), scope: "account.developer-status", key: idempotencyKey, actorID: identity.accountID, requestHash: hash, result, createdAt: timestamp });
      return result;
    });
  }

  public async updatePublisherProfile(identity: ToshAccountIdentity, input: PublisherProfileInput, idempotencyKey: string): Promise<AccountServiceResult> {
    return this.store.transaction(async (store) => {
      const account = await this.ensureAccountIn(store, identity);
      const hash = await requestHash({ action: "publisher-profile.update", input });
      const existing = await store.getIdempotency("publisher.profile", idempotencyKey, identity.accountID);
      if (existing) return this.replayResult(existing, hash);
      if (!account.publisherID) throw new AccountMutationError(404, "Publisher setup has not started.", "publisher_not_found");
      if (account.developerStatus !== "enabled") throw new AccountMutationError(403, "Enable Developer Status before editing protected publisher settings.", "developer_status_required");
      const currentProfile = await store.getPublisherProfile(account.publisherID);
      const publisher = await store.getPublisher(account.publisherID);
      if (!currentProfile || !publisher || currentProfile.accountID !== identity.accountID) throw new AccountOwnershipError();
      if (input.namespace.trim() !== currentProfile.namespace) throw new AccountMutationError(409, "Publisher namespace changes require an explicit audited transfer.", "namespace_immutable");
      validateProfile(input, false);
      const timestamp = nowISO(this.clock);
      const updatedProfile: PublisherProfile = { ...currentProfile, displayName: input.displayName.trim(), supportContact: input.supportContact.trim(), supportURL: input.supportURL.trim(), sourceRepositoryURL: safeString(input.sourceRepositoryURL), licenseIdentifier: input.licenseIdentifier.trim(), licenseURL: safeString(input.licenseURL), privacyPolicyURL: safeString(input.privacyPolicyURL), termsVersion: input.termsVersion, termsAcceptedAt: timestamp, signingEnrollmentState: safeString(input.signingEnrollmentReference) ? "enrolled" : currentProfile.signingEnrollmentState, signingEnrollmentReference: safeString(input.signingEnrollmentReference) ?? currentProfile.signingEnrollmentReference, selfDeclaredCountry: safeString(input.selfDeclaredCountry), preferredPayoutCurrency: safeString(input.preferredPayoutCurrency), updatedAt: timestamp };
      await store.savePublisherProfile(updatedProfile);
      const updatedPublisher = { ...publisher, displayName: updatedProfile.displayName, supportURL: updatedProfile.supportURL, developerModeEnabled: true, termsAcceptedAt: timestamp, updatedAt: timestamp };
      await store.savePublisher(updatedPublisher);
      const updatedAccount = { ...account, displayName: updatedProfile.displayName, updatedAt: timestamp };
      await store.saveAccount(updatedAccount);
      await this.appendAudit(store, { accountID: identity.accountID, actorID: identity.accountID, publisherID: account.publisherID, action: "publisher-profile.updated", priorState: "configured", newState: "configured", reasonCategory: "publisher", termsVersion: input.termsVersion, createdAt: timestamp });
      const result: AccountServiceResult = { account: this.projectAccount(updatedAccount), publisher: this.projectPublisher(updatedAccount, updatedPublisher, updatedProfile), developerStatus: updatedAccount.developerStatus };
      await store.saveIdempotency({ id: storageIdempotencyID("publisher.profile", idempotencyKey, identity.accountID), scope: "publisher.profile", key: idempotencyKey, actorID: identity.accountID, requestHash: hash, result, createdAt: timestamp });
      return result;
    });
  }

  public async requestMerge(identity: ToshAccountIdentity, targetAccountID: ID): Promise<{ accepted: false; automatic: false; message: string }> {
    const account = await this.ensureAccount(identity);
    const timestamp = nowISO(this.clock);
    await this.appendAudit(this.store, { accountID: account.id, actorID: identity.accountID, publisherID: account.publisherID, action: "account.merge-requested", priorState: account.id, newState: targetAccountID, reasonCategory: "merge", createdAt: timestamp });
    return { accepted: false, automatic: false, message: "Account merge requests are recorded for support review and are never applied automatically." };
  }

  public async requestTransfer(identity: ToshAccountIdentity, targetAccountID: ID): Promise<{ status: "pending"; automatic: false; message: string }> {
    const account = await this.ensureAccount(identity);
    if (!account.publisherID) throw new AccountMutationError(404, "Publisher setup has not started.", "publisher_not_found");
    const timestamp = nowISO(this.clock);
    await this.appendAudit(this.store, { accountID: account.id, actorID: identity.accountID, publisherID: account.publisherID, action: "publisher.transfer-requested", priorState: account.publisherID, newState: targetAccountID, reasonCategory: "transfer", createdAt: timestamp });
    return { status: "pending", automatic: false, message: "Publisher transfer is pending an explicit support decision. Ownership was not changed." };
  }

  public async removeAccount(identity: ToshAccountIdentity, idempotencyKey: string): Promise<AccountServiceResult> {
    return this.store.transaction(async (store) => {
      const account = await this.ensureAccountIn(store, identity);
      const hash = await requestHash({ action: "account.remove" });
      const existing = await store.getIdempotency("account.remove", idempotencyKey, identity.accountID);
      if (existing) return this.replayResult(existing, hash);
      const timestamp = nowISO(this.clock);
      const updatedAccount = { ...account, lifecycle: "removed" as AccountLifecycleState, developerStatus: "disabled-by-owner" as DeveloperStatusState, updatedAt: timestamp };
      await store.saveAccount(updatedAccount);
      const publisher = account.publisherID ? await store.getPublisher(account.publisherID) : undefined;
      if (publisher) await store.savePublisher({ ...publisher, status: "removed", developerModeEnabled: false, updatedAt: timestamp });
      await this.appendAudit(store, { accountID: identity.accountID, actorID: identity.accountID, publisherID: account.publisherID, action: "account.removed", priorState: account.lifecycle, newState: "removed", reasonCategory: "removal", createdAt: timestamp });
      const result: AccountServiceResult = { account: this.projectAccount(updatedAccount), developerStatus: updatedAccount.developerStatus };
      await store.saveIdempotency({ id: storageIdempotencyID("account.remove", idempotencyKey, identity.accountID), scope: "account.remove", key: idempotencyKey, actorID: identity.accountID, requestHash: hash, result, createdAt: timestamp });
      return result;
    });
  }

  public listAuditEvents(accountID: ID, publisherID?: ID): Promise<readonly AccountAuditEvent[]> {
    return this.store.listAccountAuditEvents(accountID, publisherID);
  }

  private async ensureAccountIn(store: MarketplaceStore, identity: ToshAccountIdentity): Promise<ToshAccountRecord> {
    const existing = await store.getAccount(identity.accountID);
    if (existing) return existing;
    const timestamp = nowISO(this.clock);
    const account = fixtureAccount(identity, timestamp);
    await store.saveAccount(account);
    return account;
  }

  private async savePublisherForEnable(store: MarketplaceStore, identity: ToshAccountIdentity, account: ToshAccountRecord, publisherID: ID, input: PublisherProfileInput, timestamp: ISODateString): Promise<Publisher> {
    const existing = await store.getPublisher(publisherID);
    if (existing) {
      if (existing.id !== account.publisherID && account.publisherID) throw new AccountOwnershipError();
      return existing;
    }
    const publisher: Publisher = { id: publisherID, username: input.namespace.trim(), displayName: input.displayName.trim(), status: "active", contactEmail: "", supportURL: input.supportURL.trim(), developerModeEnabled: true, termsAcceptedAt: timestamp, signingKeys: [], createdAt: timestamp, updatedAt: timestamp };
    await store.savePublisher(publisher);
    return publisher;
  }

  private async getPublisherProjectionFromStore(store: MarketplaceStore, account: ToshAccountRecord, publisherID: ID): Promise<PublisherProjection | undefined> {
    const publisher = await store.getPublisher(publisherID);
    const profile = await store.getPublisherProfile(publisherID);
    if (!publisher || !profile || profile.accountID !== account.id) return undefined;
    return this.projectPublisher(account, publisher, profile);
  }

  private projectAccount(account: ToshAccountRecord): ToshAccountProjection {
    return { id: account.id, displayName: account.displayName, lifecycle: account.lifecycle, developerStatus: account.developerStatus, publisherID: account.publisherID, provider: { kind: "tosh", availability: account.providerAvailability, state: account.providerAvailability === "available" ? "fresh" : "stale" }, selfDeclaredCountry: account.selfDeclaredCountry, preferredPayoutCurrency: account.preferredPayoutCurrency, safeRestrictionReason: account.restrictionReason, updatedAt: account.updatedAt };
  }

  private projectPublisher(account: ToshAccountRecord, publisher: Publisher, profile: PublisherProfile): PublisherProjection {
    return { publisherID: publisher.id, accountID: account.id, namespace: profile.namespace, displayName: profile.displayName, supportContact: profile.supportContact, supportURL: profile.supportURL, sourceRepositoryURL: profile.sourceRepositoryURL, licenseIdentifier: profile.licenseIdentifier, licenseURL: profile.licenseURL, privacyPolicyURL: profile.privacyPolicyURL, termsVersion: profile.termsVersion, termsAcceptedAt: profile.termsAcceptedAt, signingEnrollmentState: profile.signingEnrollmentState, selfDeclaredCountry: profile.selfDeclaredCountry, preferredPayoutCurrency: profile.preferredPayoutCurrency, status: publisher.status, developerStatus: account.developerStatus, updatedAt: profile.updatedAt };
  }

  private async appendAudit(store: MarketplaceStore, fields: Omit<AccountAuditEvent, "id">): Promise<void> {
    await store.appendAccountAuditEvent({ id: crypto.randomUUID(), ...fields });
  }

  private replayResult(record: { requestHash: string; result: unknown }, expectedHash: string): AccountServiceResult {
    if (record.requestHash !== expectedHash) throw new AccountIdempotencyConflictError();
    if (typeof record.result !== "object" || record.result === null || !("account" in record.result) || !("developerStatus" in record.result)) throw new AccountMutationError(409, "The stored mutation result is unavailable.", "idempotency_conflict");
    return record.result as AccountServiceResult;
  }
}

export interface FixtureToshAccountService {
  authenticateBearerToken(token: string): Promise<ToshAccountIdentity | undefined>;
}

export class MemoryToshAccountIdentityService implements FixtureToshAccountService {
  public constructor(private readonly token: string, private readonly identity: ToshAccountIdentity) {}

  public authenticateBearerToken(token: string): Promise<ToshAccountIdentity | undefined> {
    return Promise.resolve(token === this.token ? this.identity : undefined);
  }
}

export function createFixtureIdentityProvider(identity: ToshAccountIdentity, token = "fixture-account-token"): { identityProvider: ToshAccountIdentityProvider; accountService: MemoryToshAccountIdentityService; token: string } {
  const accountService = new MemoryToshAccountIdentityService(token, identity);
  return { accountService, identityProvider: new (class implements ToshAccountIdentityProvider { public authenticate(request: Request): Promise<ToshAccountIdentity | undefined> { const header = request.headers.get("authorization"); const match = header?.match(/^Bearer ([^\s]+)$/); return match?.[1] === token ? accountService.authenticateBearerToken(token) : Promise.resolve(undefined); } })(), token };
}