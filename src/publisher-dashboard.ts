import type {
  DashboardComponentProjection,
  DashboardProductProjection,
  DashboardReleaseProjection,
  DashboardWidgetProjection,
  EarningsOverviewProjection,
  ID,
  Publisher,
  PublisherDashboardProjection,
  PublisherProjection,
  Release,
  StatementProjection,
  SubmissionStatus,
  ToshAccountRecord,
  ToshAccountProjection,
  WithdrawalProjection,
} from "./domain";
import { AccountOwnershipError } from "./account";
import type { ToshAccountDomainService } from "./account";
import type { ToshAccountIdentity } from "./account-authorization";
import type { EarningsProjectionProvider } from "./earnings-projections";
import type { MarketplaceStore } from "./storage";
import type { WithdrawalBoundary, WithdrawalRequestInput } from "./withdrawal-boundary";

function releaseProjection(release: Release | undefined): DashboardReleaseProjection | undefined {
  if (!release) return undefined;
  return { id: release.id, version: release.version, releaseNotes: release.releaseNotes, status: release.status, reviewStatus: release.reviewStatus, publishedAt: release.publishedAt, quarantinedAt: release.quarantinedAt, revokedAt: release.revokedAt };
}

function productLifecycle(product: { publicationStatus: DashboardProductProjection["publicationStatus"] }, releases: readonly DashboardReleaseProjection[], submissions: readonly SubmissionStatus[]): DashboardProductProjection["lifecycle"] {
  const current = releases.find((release) => release.status === "published") ?? releases[0];
  if (current) {
    if (current.status === "quarantined") return "quarantined";
    if (current.status === "revoked") return "revoked";
    if (current.status === "archived") return "archived";
    if (current.status === "superseded") return "superseded";
    if (current.status === "published") return "published";
    if (current.status === "under-review") return "under-review";
    if (current.status === "validating") return "validating";
  }
  if (submissions.includes("validating")) return "validating";
  if (submissions.includes("under-review") || submissions.includes("needs-human-review")) return "under-review";
  if (product.publicationStatus === "archived") return "archived";
  return "draft";
}

export class PublisherDashboardService {
  public constructor(
    private readonly store: MarketplaceStore,
    private readonly accounts: ToshAccountDomainService,
    private readonly earnings: EarningsProjectionProvider,
    private readonly withdrawals: WithdrawalBoundary,
  ) {}

  public async getDashboard(identity: ToshAccountIdentity, publisherID: ID): Promise<PublisherDashboardProjection> {
    const { account, publisher, accountProjection, publisherProjection } = await this.authorize(identity, publisherID);
    const products = publisher ? await this.projectProducts(publisherID) : [];
    const earnings = await this.earnings.getOverview(publisherID);
    const withdrawal = await this.withdrawals.getProjection(publisherID, publisherProjection?.selfDeclaredCountry, publisherProjection?.preferredPayoutCurrency, earnings);
    const statements = await this.earnings.listStatements(publisherID);
    const canPublish = this.canPublish(account, publisher);
    return { providerState: "local-preview", stale: earnings.stale || withdrawal.stale, account: accountProjection, publisher: publisherProjection, products, earnings, statements, withdrawal, capabilities: { canCreateDraft: canPublish, canSubmit: canPublish, canEditPublisher: canPublish, canRequestWithdrawal: account.lifecycle !== "removed" && account.lifecycle !== "suspended" } };
  }

  public async getEarnings(identity: ToshAccountIdentity, publisherID: ID): Promise<EarningsOverviewProjection> {
    await this.authorize(identity, publisherID);
    return this.earnings.getOverview(publisherID);
  }

  public async listStatements(identity: ToshAccountIdentity, publisherID: ID): Promise<readonly StatementProjection[]> {
    await this.authorize(identity, publisherID);
    return this.earnings.listStatements(publisherID);
  }

  public async getStatement(identity: ToshAccountIdentity, publisherID: ID, statementID: ID): Promise<StatementProjection | undefined> {
    await this.authorize(identity, publisherID);
    return this.earnings.getStatement(publisherID, statementID);
  }

  public async getWithdrawal(identity: ToshAccountIdentity, publisherID: ID): Promise<WithdrawalProjection> {
    const { publisherProjection } = await this.authorize(identity, publisherID);
    const earnings = await this.earnings.getOverview(publisherID);
    return this.withdrawals.getProjection(publisherID, publisherProjection?.selfDeclaredCountry, publisherProjection?.preferredPayoutCurrency, earnings);
  }
  public async requestWithdrawal(identity: ToshAccountIdentity, input: Omit<WithdrawalRequestInput, "publisherID" | "actorID"> & { publisherID: ID }): Promise<WithdrawalProjection> {
    const { account, publisherProjection } = await this.authorize(identity, input.publisherID);
    if (account.lifecycle === "suspended" || account.lifecycle === "removed") throw new AccountOwnershipError();
    const earnings = await this.earnings.getOverview(input.publisherID);
    const country = input.country || publisherProjection?.selfDeclaredCountry || "";
    const currency = input.currency || publisherProjection?.preferredPayoutCurrency || "";
    return this.withdrawals.request({ ...input, actorID: identity.accountID, country, currency }, earnings);
  }

  private async authorize(identity: ToshAccountIdentity, publisherID: ID): Promise<{ account: ToshAccountRecord; publisher?: Publisher; accountProjection: ToshAccountProjection; publisherProjection?: PublisherProjection }> {
    if (!identity.publisherID || identity.publisherID !== publisherID) throw new AccountOwnershipError();
    const account = await this.accounts.ensureAccount(identity);
    if (account.publisherID !== publisherID) throw new AccountOwnershipError();
    const publisher = await this.store.getPublisher(publisherID);
    const publisherProjection = await this.accounts.getPublisherProjection(identity);
    if (publisherProjection && publisherProjection.accountID !== account.id) throw new AccountOwnershipError();
    return { account, publisher, accountProjection: await this.accounts.getAccountProjection(identity), publisherProjection };
  }

  private canPublish(account: ToshAccountRecord, publisher: Publisher | undefined): boolean {
    return account.lifecycle === "signed-in" && account.developerStatus === "enabled" && publisher?.status === "active" && publisher.developerModeEnabled === true;
  }

  private async projectProducts(publisherID: ID): Promise<readonly DashboardProductProjection[]> {
    const products = (await this.store.listProducts()).filter((product) => product.publisherID === publisherID);
    const projections: DashboardProductProjection[] = [];
    for (const product of products) {
      const components = await this.store.listComponents(product.id);
      const componentProjections: DashboardComponentProjection[] = [];
      const allReleases: DashboardReleaseProjection[] = [];
      for (const component of components) {
        const widgets = await this.store.listWidgets(component.id);
        const releases = (await this.store.listReleases(component.id)).map((release) => releaseProjection(release)).filter((release): release is DashboardReleaseProjection => Boolean(release));
        allReleases.push(...releases);
        const widgetProjections: DashboardWidgetProjection[] = widgets.map((widget) => ({ id: widget.id, name: widget.name, icon: widget.icon, description: widget.description, supportedSizes: widget.supportedSizes, states: widget.states, capabilityIDs: widget.capabilityIDs }));
        componentProjections.push({ id: component.id, hostID: component.hostID, packageFormat: component.packageFormat, releaseChannel: component.releaseChannel, capabilities: component.capabilities, widgets: widgetProjections, releases, currentReleaseID: component.currentReleaseID });
      }
      const submissions = await this.store.listSubmissions(publisherID);
      const submissionStatuses = submissions.filter((submission) => submission.productID === product.id).map((submission) => submission.status);
      projections.push({ id: product.id, name: product.name, icon: product.icon, shortDescription: product.shortDescription, tags: product.tags, publicationStatus: product.publicationStatus, sourceRepositoryURL: product.sourceRepositoryURL, licenseIdentifier: product.licenseIdentifier, licenseURL: product.licenseURL, supportURL: product.supportURL, privacyPolicyURL: product.privacyPolicyURL, components: componentProjections, submissionStatuses, lifecycle: productLifecycle(product, allReleases, submissionStatuses), updatedAt: product.updatedAt });
    }
    return projections;
  }
}