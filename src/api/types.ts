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

export interface CreateMeterInput {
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
