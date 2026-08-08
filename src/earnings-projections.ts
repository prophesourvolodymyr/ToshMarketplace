import type {
  EconomyPlan,
  EarningsOverviewProjection,
  EarningsPeriodProjection,
  StatementProjection,
  ID,
} from "./domain";

export interface EarningsProjectionProvider {
  getOverview(publisherID: ID): Promise<EarningsOverviewProjection>;
  listStatements(publisherID: ID): Promise<readonly StatementProjection[]>;
  getStatement(publisherID: ID, statementID: ID): Promise<StatementProjection | undefined>;
}

function defaultPeriod(): EarningsPeriodProjection {
  return {
    id: "period.tosh-plus.2026-07",
    plan: "tosh+",
    periodStart: "2026-07-01T00:00:00.000Z",
    periodEnd: "2026-07-31T23:59:59.999Z",
    periodStatus: "closed",
    currency: "USD",
    netDistributableReceiptsCents: 12450,
    poolRate: 0.7,
    policyVersion: "pool-policy-2026-01",
    qualifiedUnits: 1200,
    unitDenominator: 10000,
    baseUnits: 1080,
    favoriteBoostUnits: 120,
    allocationLines: [{ productID: "product.focus-field-guide", releaseID: "release.focus.notch.1", productName: "Focus Field Guide", version: "1.2.0", qualifiedUnits: 1200, baseUnits: 1080, favoriteBoostUnits: 120, allocationCents: 4825, eligibility: "ordinary-and-premium" }],
    reserveCents: 400,
    adjustmentCents: -75,
    safeAdjustmentReason: "Refund reserve correction",
  };
}

function openPeriod(): EarningsPeriodProjection {
  return {
    id: "period.tosh-plus-plus.2026-08",
    plan: "tosh++",
    periodStart: "2026-08-01T00:00:00.000Z",
    periodEnd: "2026-08-31T23:59:59.999Z",
    periodStatus: "open",
    currency: "USD",
    netDistributableReceiptsCents: 0,
    poolRate: 0.75,
    policyVersion: "pool-policy-2026-02",
    qualifiedUnits: 320,
    unitDenominator: 2400,
    baseUnits: 280,
    favoriteBoostUnits: 40,
    allocationLines: [{ productID: "product.focus-field-guide", releaseID: "release.focus.launch.1", productName: "Focus Field Guide", version: "1.2.0", qualifiedUnits: 320, baseUnits: 280, favoriteBoostUnits: 40, allocationCents: 0, eligibility: "ordinary" }],
    reserveCents: 0,
    adjustmentCents: 0,
  };
}

function defaultOverview(): EarningsOverviewProjection {
  return {
    providerState: "local-preview",
    stale: false,
    currency: "USD",
    periods: [defaultPeriod(), openPeriod()],
    balance: { currency: "USD", state: "available", availableCents: 4825, pendingCents: 0, paidCents: 3000, heldCents: 400, negativeCents: 0 },
    lifetimePaidCents: 3000,
  };
}

function statementFromPeriod(period: EarningsPeriodProjection, publisherID: ID): StatementProjection {
  return {
    id: `statement.${period.id}`,
    publisherID,
    plan: period.plan,
    periodStart: period.periodStart,
    periodEnd: period.periodEnd,
    periodStatus: period.periodStatus === "locked" ? "locked" : period.periodStatus === "adjustment-open" ? "adjustment-open" : "closed",
    currency: period.currency,
    policyVersion: period.policyVersion,
    allocationLines: period.allocationLines,
    reserveCents: period.reserveCents,
    adjustmentCents: period.adjustmentCents,
    balance: { availableCents: 4825, pendingCents: 0, paidCents: 3000, heldCents: 400, negativeCents: 0 },
    providerReference: `local-statement:${period.id}`,
    immutable: true,
    createdAt: period.periodEnd,
  };
}

function noEarningsOverview(): EarningsOverviewProjection {
  return {
    providerState: "local-preview",
    stale: false,
    currency: "USD",
    periods: [],
    balance: { currency: "USD", state: "no-earnings", availableCents: 0, pendingCents: 0, paidCents: 0, heldCents: 0, negativeCents: 0 },
    lifetimePaidCents: 0,
  };
}

export class MemoryEarningsProjectionProvider implements EarningsProjectionProvider {
  private readonly overviewByPublisher = new Map<ID, EarningsOverviewProjection>();
  private readonly statementsByPublisher = new Map<ID, readonly StatementProjection[]>();

  public constructor(seed: Readonly<Record<ID, EarningsOverviewProjection>> = {}) {
    for (const [publisherID, overview] of Object.entries(seed)) this.setOverview(publisherID, overview);
  }

  public setOverview(publisherID: ID, overview: EarningsOverviewProjection): void {
    const cloned = structuredClone(overview);
    this.overviewByPublisher.set(publisherID, cloned);
    this.statementsByPublisher.set(publisherID, cloned.periods.filter((period) => period.periodStatus === "closed" || period.periodStatus === "adjustment-open" || period.periodStatus === "locked").map((period) => statementFromPeriod(period, publisherID)));
  }

  public setNoEarnings(publisherID: ID): void {
    this.overviewByPublisher.set(publisherID, noEarningsOverview());
    this.statementsByPublisher.set(publisherID, []);
  }

  public async getOverview(publisherID: ID): Promise<EarningsOverviewProjection> {
    const overview = this.overviewByPublisher.get(publisherID) ?? defaultOverview();
    return structuredClone(overview);
  }

  public async listStatements(publisherID: ID): Promise<readonly StatementProjection[]> {
    const statements = this.statementsByPublisher.get(publisherID);
    if (statements) return structuredClone(statements);
    const overview = await this.getOverview(publisherID);
    const generated = overview.periods.filter((period) => period.periodStatus === "closed" || period.periodStatus === "adjustment-open" || period.periodStatus === "locked").map((period) => statementFromPeriod(period, publisherID));
    this.statementsByPublisher.set(publisherID, generated);
    return structuredClone(generated);
  }

  public async getStatement(publisherID: ID, statementID: ID): Promise<StatementProjection | undefined> {
    const statements = await this.listStatements(publisherID);
    return structuredClone(statements.find((statement) => statement.id === statementID));
  }

  public static overviewForPlan(plan: EconomyPlan, status: EarningsPeriodProjection["periodStatus"]): EarningsOverviewProjection {
    const period = plan === "tosh+" ? defaultPeriod() : openPeriod();
    return { ...defaultOverview(), periods: [{ ...period, periodStatus: status }] };
  }
}