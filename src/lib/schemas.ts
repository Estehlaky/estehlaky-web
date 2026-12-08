import { z } from 'zod';
import type { TFunction } from 'i18next';
import { PHONE_PATTERN, normalizePhone } from './phone';

/**
 * Schemas are factories so validation messages follow the active language.
 * Rules mirror the API: passwords are 8 to 128 characters.
 */
const required = (t: TFunction) => z.string().trim().min(1, t('validation.required'));
const password = (t: TFunction) =>
  z.string().min(8, t('validation.passwordMin')).max(128, t('validation.passwordMax'));
const email = (t: TFunction) => required(t).email(t('validation.email'));
const optionalPhone = (t: TFunction) =>
  z
    .string()
    .trim()
    .refine((v) => v === '' || PHONE_PATTERN.test(normalizePhone(v)), t('validation.phone'));
const code = (t: TFunction) => z.string().trim().min(4, t('validation.code'));

const matches = <T extends { newPassword: string; confirmPassword: string }>(t: TFunction) => ({
  check: (d: T) => d.newPassword === d.confirmPassword,
  params: { path: ['confirmPassword'], message: t('validation.passwordMismatch') },
});

export const loginSchema = (t: TFunction) =>
  z.object({ identifier: z.string().trim().min(1, t('validation.identifierRequired')), password: z.string().min(1, t('validation.required')) });

export const twoFactorSchema = (t: TFunction) => z.object({ code: code(t) });

export const registerSchema = (t: TFunction) =>
  z.object({
    fullName: z.string().trim().min(2, t('validation.nameMin')).max(200, t('validation.nameMax')),
    email: email(t),
    phone: optionalPhone(t),
    password: password(t),
  });

export const forgotSchema = (t: TFunction) =>
  z.object({ identifier: z.string().trim().min(1, t('validation.identifierRequired')) });

export const resetSchema = (t: TFunction) => {
  const m = matches<{ newPassword: string; confirmPassword: string; otp: string }>(t);
  return z
    .object({ otp: code(t), newPassword: password(t), confirmPassword: z.string() })
    .refine(m.check, m.params);
};

export const changePasswordSchema = (t: TFunction) => {
  const m = matches<{ newPassword: string; confirmPassword: string; currentPassword: string }>(t);
  return z
    .object({ currentPassword: required(t), newPassword: password(t), confirmPassword: z.string() })
    .refine(m.check, m.params);
};

export const profileSchema = (t: TFunction) =>
  z.object({
    fullName: z.string().trim().min(2, t('validation.nameMin')).max(200, t('validation.nameMax')),
    phoneNumber: optionalPhone(t),
    language: z.enum(['ar', 'en']),
  });

export const propertyNameSchema = (t: TFunction) =>
  z.object({ name: required(t).max(100, t('validation.propertyNameMax')) });
export const joinSchema = (t: TFunction) => z.object({ code: required(t) });
export const codeSchema = (t: TFunction) => z.object({ code: code(t) });
export const optionalPasswordSchema = z.object({ password: z.string() });
export const emailChangeSchema = (t: TFunction) =>
  z.object({ newEmail: email(t), currentPassword: z.string() });
