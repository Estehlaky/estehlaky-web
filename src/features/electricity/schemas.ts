import { z } from 'zod';
import type { TFunction } from 'i18next';
import { isFuture } from '@/lib/dates';
import { isDecimal, normalizeNumber, parseDecimal } from '@/lib/numbers';
import type { MeterDto } from '@/api/types';

/** Rules mirror the API's documented limits (names 1 to 100, notes up to 500, two decimals, no future times). */
const decimal = (t: TFunction, positive = false) =>
  z
    .string()
    .trim()
    .min(1, t('validation.required'))
    .refine((v) => v === '' || isDecimal(v), t('validation.decimal'))
    .refine((v) => !positive || !isDecimal(v) || (parseDecimal(v) ?? 0) > 0, t('validation.positive'));

const moment = (t: TFunction) =>
  z.string().min(1, t('validation.required')).refine((v) => !isFuture(v), t('validation.future'));

const note = (t: TFunction) => z.string().max(500, t('validation.noteMax'));
const name100 = (t: TFunction) => z.string().trim().min(1, t('validation.required')).max(100, t('validation.max100'));
const tierDay = (t: TFunction) =>
  z.string().trim().refine((v) => v === '' || (/^\d{1,2}$/.test(v) && Number(v) >= 1 && Number(v) <= 28), t('validation.tierDay'));

export const meterCreateSchema = (t: TFunction) =>
  z
    .object({
      label: name100(t),
      billingMode: z.enum(['Prepaid', 'Postpaid']),
      unit: z.enum(['KiloWattHour', 'Egp', 'KiloWattHourAndEgp']),
      category: z.enum(['Household', 'Commercial', 'CodeMeter']),
      tierResetDay: tierDay(t),
    })
    .refine((d) => d.billingMode === 'Prepaid' || d.unit === 'KiloWattHour', {
      path: ['unit'],
      message: t('validation.postpaidUnit'),
    });

export const meterEditSchema = (t: TFunction) => z.object({ label: name100(t), tierResetDay: tierDay(t) });

export const readingSchema = (t: TFunction, meter: Pick<MeterDto, 'unit'>) =>
  z
    .object({
      value: decimal(t),
      secondaryValue: z.string().trim(),
      observedAt: moment(t),
      isMeterReset: z.boolean(),
      note: note(t),
    })
    .superRefine((d, ctx) => {
      if (meter.unit !== 'KiloWattHourAndEgp') return;
      if (d.secondaryValue === '') {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['secondaryValue'], message: t('validation.secondaryRequired') });
      } else if (!isDecimal(d.secondaryValue)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['secondaryValue'], message: t('validation.decimal') });
      }
    });

export const rechargeSchema = (t: TFunction) =>
  z.object({ amount: decimal(t, true), occurredAt: moment(t), note: note(t) });

const posNumber = (v: string) => /^\d+(\.\d+)?$/.test(normalizeNumber(v));
const toNumber = (v: string) => Number(normalizeNumber(v));

export const applianceSchema = (t: TFunction) =>
  z
    .object({
      name: name100(t),
      category: z.enum(['Cooling', 'Heating', 'Lighting', 'Kitchen', 'Laundry', 'WaterHeating', 'Entertainment', 'Office', 'Other']),
      applianceType: z.string().trim().max(100, t('validation.max100')),
      estimatedConsumption: z
        .string()
        .trim()
        .min(1, t('validation.required'))
        .refine((v) => posNumber(v) && toNumber(v) <= 1_000_000, t('validation.consumptionRange')),
      consumptionUnit: z.enum(['Watt', 'KwhPerDay', 'KwhPerMonth']),
      seasonalUse: z.enum(['AllYear', 'Summer', 'Winter']),
      higherConsumptionSeason: z.enum(['', 'Summer', 'Winter']),
      seasonalDifferencePercent: z
        .string()
        .trim()
        .refine(
          (v) => v === '' || (posNumber(v) && toNumber(v) > 0 && toNumber(v) <= 1000),
          t('validation.percentRange'),
        ),
    })
    .refine((d) => (d.higherConsumptionSeason === '') === (d.seasonalDifferencePercent === ''), {
      path: ['seasonalDifferencePercent'],
      message: t('validation.seasonPair'),
    });
