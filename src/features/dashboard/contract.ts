import { z } from 'zod';
import { ApiError } from '../../api/errors.ts';

export const utilities = ['electricity', 'water', 'gas'] as const;
const date = z.iso.datetime({ offset: true });
const amount = z.number().nullable();
const home = z.object({
  id: z.guid(), name: z.string(), role: z.enum(['Owner', 'Manager', 'Viewer', 'Tenant']),
  memberCount: z.number().int().nonnegative(), budget: amount, canRecord: z.boolean(), canManage: z.boolean(),
});
export const ledger = z.object({
  from: date, to: date, rechargeCount: z.number().int().nonnegative(), recharged: z.number(),
  openingEgp: amount, remainingEgp: amount, spentEgp: amount,
  openingEstimated: z.boolean(), remainingEstimated: z.boolean(), spendingEstimated: z.boolean(),
  remainingUnits: amount, usedUnits: amount, unitsEstimated: z.boolean(), usedEstimated: z.boolean(),
  equivalentEgp: amount, equivalentUnits: amount, equivalentSpentEgp: amount, equivalentUsedUnits: amount,
  rateVerified: z.boolean().nullable(), firstReading: date.nullable(), lastReading: date.nullable(),
});
export type PeriodLedger = z.infer<typeof ledger>;
const meter = z.object({
  activity: ledger.nullish(),
  id: z.guid(), propertyId: z.guid(), label: z.string(), utility: z.enum(utilities),
  prepaid: z.boolean(), unit: z.string(), reading: amount, observedAt: date.nullable(),
  balance: amount, sinceReading: z.number(), lastRechargeAt: date.nullable(), lastRecharge: amount,
  monthlyRecharges: z.array(z.number()).length(6), daysLeft: amount,
  status: z.enum(['ok', 'critical', 'low', 'stale', 'none']),
});
const overview = z.object({ asOf: date, properties: z.array(home), meters: z.array(meter) });

export type Utility = (typeof utilities)[number];
export type Home = z.infer<typeof home>;
export type Meter = z.infer<typeof meter>;
export type Overview = z.infer<typeof overview>;

// A gateway can deliver valid JSON with incomplete data. Do not put a broken
// snapshot in React Query or propagate input values into failure reports.
export function parseOverview(value: unknown): Overview {
  const result = overview.safeParse(value);
  if (!result.success) throw new ApiError(0, { failure: 'response' });
  return result.data;
}
