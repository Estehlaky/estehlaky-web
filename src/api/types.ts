/** Types mirror the Estehlaky API v1 OpenAPI document. */

export type Language = 'ar' | 'en';

export const PropertyRole = { Owner: 1, Manager: 2, Tenant: 3, Viewer: 4 } as const;
export type PropertyRole = (typeof PropertyRole)[keyof typeof PropertyRole];

export interface UserDto {
  id: string;
  email: string;
  phone: string | null;
  fullName: string | null;
  preferredLanguage: string;
  /** The API serialises enums by name ("System" | "Light" | "Dark"). */
  theme: number | string;
}

export interface AuthResponseDto {
  accessToken: string;
  accessTokenExpiresAt: string;
  /** Always empty: the API keeps the refresh token in an HttpOnly cookie. Never used by the app. */
  refreshToken?: string | null;
  refreshTokenExpiresAt: string;
  user: UserDto;
}

export interface LoginTwoFactorDto {
  twoFactorRequired?: boolean;
  challenge: string;
  expiresAt?: string;
  sentTo?: string[];
}

/** Login answers with tokens, or with a 2FA challenge when two-step sign-in is on. */
export type LoginResult = AuthResponseDto | LoginTwoFactorDto;

export interface PropertyDto {
  actions?: string[];
  editOwnRecord?: boolean;
  id: string;
  name: string;
  myRole: PropertyRole;
  memberCount: number;
  /** Concurrency token: send it back when renaming. */
  version: string;
  createdAt: string;
}

export interface MemberDto {
  userId: string;
  name: string;
  role: PropertyRole;
  joinedAt: string;
}

export interface InvitationDto {
  id: string;
  role: PropertyRole;
  expiresAt: string;
  createdAt: string;
  invitedByUserId: string;
}

export interface InvitationCreatedDto {
  id: string;
  role: PropertyRole;
  /** Only returned once, at creation. */
  code: string;
  expiresAt: string;
}

export interface SessionDto {
  id: string;
  deviceId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  startedAt: string;
  lastActiveAt: string;
  expiresAt: string;
}

export interface TwoFactorStatusDto {
  enabled: boolean;
  emailConfirmed: boolean;
  phoneConfirmed: boolean;
}

/** The docs say the profile endpoint returns a token pair; in practice it returns just the user. Handle both. */
export type ProfileUpdateResult = AuthResponseDto | UserDto;

export interface UpdateProfileInput {
  theme?: 'system' | 'light' | 'dark';
  fullName?: string | null;
  phoneNumber?: string | null;
  language?: Language | null;
}

/* ---------- Electricity ---------- */
/* The API accepts enums by name or number and answers with names; we keep the names. */

export type BillingMode = 'Prepaid' | 'Postpaid';
export type MeterUnit = 'KiloWattHour' | 'CubicMeter' | 'Egp' | 'KiloWattHourAndEgp';
export type MeterCategory = 'Household' | 'Commercial' | 'CodeMeter';
export type ApplianceCategory =
  | 'Cooling' | 'Heating' | 'Lighting' | 'Kitchen' | 'Laundry' | 'WaterHeating' | 'Entertainment' | 'Office' | 'Other';
export type ConsumptionUnit = 'Watt' | 'KwhPerDay' | 'KwhPerMonth';
export type SeasonalUse = 'AllYear' | 'Summer' | 'Winter';
export type Season = 'Summer' | 'Winter';

export interface MeterDto {
  id: string;
  propertyId: string;
  label: string;
  /** Fixed at creation. */
  billingMode: BillingMode;
  /** Fixed at creation. */
  unit: MeterUnit;
  /** Fixed at creation. */
  category: MeterCategory;
  /** Day of the month (1 to 28) when the meter returns to the first consumption tier. */
  tierResetDay: number;
  version: string;
  createdAt: string;
}

export interface ApplianceDto {
  id: string;
  meterId: string;
  name: string;
  category: ApplianceCategory;
  applianceType: string | null;
  estimatedConsumption: number;
  consumptionUnit: ConsumptionUnit;
  seasonalUse: SeasonalUse;
  higherConsumptionSeason: Season | null;
  seasonalDifferencePercent: number | null;
  version: string;
  createdAt: string;
}

export interface ReadingDto {
  id: string;
  meterId: string;
  /** Prepaid: remaining balance. Postpaid: cumulative meter index. kWh when the meter tracks kWh and EGP. */
  value: number;
  /** The EGP balance, only for prepaid kWh-and-EGP meters. */
  secondaryValue: number | null;
  observedAt: string;
  isMeterReset: boolean;
  note: string | null;
  recordedByUserId: string | null;
  version: string;
  enteredAt: string;
}

export interface RechargeDto {
  id: string;
  meterId: string;
  amount: number;
  occurredAt: string;
  note: string | null;
  recordedByUserId: string | null;
  version: string;
  enteredAt: string;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface OpeningReading {
  value: number;
  secondaryValue?: number;
  observedAt?: string;
}

export interface CreateMeterInput {
  openingReading?: OpeningReading;
  label: string;
  billingMode: BillingMode;
  unit: MeterUnit;
  category: MeterCategory;
  tierResetDay?: number;
}

export interface ApplianceInput {
  name: string;
  category: ApplianceCategory;
  applianceType: string | null;
  estimatedConsumption: number;
  consumptionUnit: ConsumptionUnit;
  seasonalUse: SeasonalUse;
  higherConsumptionSeason: Season | null;
  seasonalDifferencePercent: number | null;
}

export interface ReadingInput {
  value: number;
  secondaryValue: number | null;
  observedAt: string;
  isMeterReset: boolean;
  note: string | null;
}

export interface RechargeInput {
  amount: number;
  occurredAt: string;
  note: string | null;
}

export interface PageParams {
  /** ISO 8601 with an offset, for example 2026-12-01T00:00:00Z. */
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

/* ---------- Analytics and pricing ---------- */

export type AnalyticsReasonCode =
  | 'MissingStartReading'
  | 'MissingEndReading'
  | 'MissingReadingBeforeReset'
  | 'UnmarkedMeterReset'
  | 'MissingRecharge'
  | 'RechargePreventsKwh'
  | 'IncreasedKwhBalance'
  | 'KwhNotTracked'
  | 'ConsumptionUnavailable'
  | 'NoTariff'
  | 'OpeningConsumptionUnknown'
  | 'CycleConsumptionUnavailable'
  | 'TariffLookupUnavailable'
  | 'RechargePreventsM3'
  | 'IncreasedM3Balance'
  | 'M3NotTracked';

/** One analytics number. `value` is null when the API could not work it out; `reason` then says why. */
export interface AnalyticsFigureDto {
  /** AnalyticsStatus: 1 Available, 2 InsufficientData, 3 NotApplicable. The app relies on `value` and `reason`. */
  status: number | string;
  value: number | null;
  estimated: boolean;
  reason: string | null;
  reasonCode?: AnalyticsReasonCode | null;
}

export interface MeterAnalyticsSummaryDto {
  ledger?: import('../features/dashboard/contract').PeriodLedger | null;
  meterId: string;
  from: string;
  to: string;
  cost: AnalyticsFigureDto;
  currency: string;
  periodIsWholeCycle: boolean;
  tariffId: string | null;
  tariffIsVerified: boolean | null;
}

export interface ConsumptionSummaryDto extends MeterAnalyticsSummaryDto {
  consumptionKwh: AnalyticsFigureDto;
}

export interface VolumeConsumptionSummaryDto extends MeterAnalyticsSummaryDto {
  consumptionM3: AnalyticsFigureDto;
}

export interface AnalyticsParams {
  /** ISO 8601 with an offset. Omit the entire range to use the latest available readings. */
  from: string;
  to: string;
}

export interface TariffTierDto {
  order: number;
  fromKwh: number;
  /** Null on the last tier, which is open-ended. */
  upToKwh: number | null;
  pricePerKwh: number;
  serviceFee: number;
  /** Equal to fromKwh for progressive billing, 0 for re-pricing. */
  pricedFromKwh: number;
}

export interface TariffDto {
  id: string;
  category: MeterCategory;
  billingMode: BillingMode;
  effectiveFrom: string;
  isVerified: boolean;
  note: string | null;
  tiers: TariffTierDto[];
  createdAt: string;
  verifiedAt: string | null;
  verifiedByUserId: string | null;
}

export interface CreateTariffInput {
  category: MeterCategory;
  billingMode: BillingMode;
  effectiveFrom: string;
  isVerified: boolean;
  note: string | null;
  tiers: TariffTierDto[];
}

export interface SetTariffVerificationInput {
  isVerified: boolean;
  note: string | null;
}

export interface TariffFilter {
  category?: MeterCategory;
  billingMode?: BillingMode;
}

export interface BillLineDto {
  tier: number;
  kwh: number;
  pricePerKwh: number;
  amount: number;
}

export interface BillEstimateDto {
  meterId: string;
  kwh: number;
  cycleStart: string;
  cycleEnd: string;
  tariffId: string;
  tariffIsVerified: boolean;
  lines: BillLineDto[];
  energy: number;
  serviceFee: number;
  total: number;
  currency: string;
}

/* ---------- Administration ---------- */

export interface RoleDto {
  id: string;
  name: string;
  /** Admin and User: used by the app itself, so they cannot be deleted. */
  isBuiltIn: boolean;
  /** People holding the role (deleted accounts are not counted). */
  memberCount: number;
}

export interface RoleMemberDto {
  userId: string;
  email: string;
  fullName: string | null;
}

export interface AdminUserDto {
  id: string;
  fullName: string | null;
  email: string;
  createdAt: string;
  roles: string[];
}

export interface AuditLogDto {
  id: string;
  createdAt: string;
  userId: string | null;
  userEmail: string | null;
  userName: string | null;
  /** "Category.Event", for example "Role.Created". */
  eventType: string;
  ipAddress: string | null;
  userAgent: string | null;
  /** JSON text with ids and values that explain the event. Never holds secrets. */
  details: string | null;
  isSuspicious: boolean;
}

export interface AuditFilter {
  userId?: string;
  /** A prefix: "Role" finds every Role.* event. */
  eventType?: string;
  /** ISO 8601 with an offset. */
  from?: string;
  to?: string;
  suspiciousOnly?: boolean;
}
