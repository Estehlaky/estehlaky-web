import type { TFunction } from 'i18next';
import { ApiError } from '@/api/errors';

/** Turns any thrown value into a sentence the person can act on. */
export function errorMessage(err: unknown, t: TFunction): string {
  if (!(err instanceof ApiError)) return t('errors.generic');

  if (err.uncertain) return t('errors.unconfirmed');
  if (err.failure === 'offline') return t('errors.offline');
  if (err.failure === 'timeout' || err.status === 408) return t('errors.timeout');
  if (err.failure === 'response') return t('errors.incomplete');

  switch (err.code) {
    case 'Auth.InvalidCredentials':
      return t('errors.invalidCredentials');
    case 'Auth.LockedOut':
      return t('errors.lockedOut');
    case 'Auth.EmailTaken':
      return t('errors.emailTaken');
    case 'Auth.EmailUnchanged':
      return t('errors.emailUnchanged');
    case 'Auth.EmailAlreadyConfirmed':
    case 'Auth.PhoneAlreadyConfirmed':
      return t('errors.alreadyVerified');
    case 'Auth.ExternalAccountConflict':
      return t('errors.externalConflict');
    case 'Auth.ExternalProviderNotConfigured':
      return t('errors.externalNotConfigured');
    case 'Auth.InvalidExternalToken':
      return t('errors.externalInvalid');
    case 'Auth.ExternalEmailMissing':
      return t('errors.externalEmailMissing');
    case 'Auth.InvalidTwoFactorCode':
    case 'Auth.InvalidEmailChangeCode':
    case 'Auth.InvalidResetOtp':
    case 'Auth.InvalidResetToken':
    case 'Auth.InvalidConfirmationOtp':
    case 'Auth.InvalidEmailConfirmationOtp':
    case 'Auth.InvalidPhoneConfirmationOtp':
      return t('errors.invalidCode');
    case 'Auth.InvalidRefreshToken':
    case 'Auth.RefreshTokenReused':
    case 'Auth.SessionNotFound':
    case 'Auth.UserNotFound':
    case 'Auth.TokenRequired':
    case 'Auth.InvalidAccessToken':
    case 'Auth.ExpiredAccessToken':
      return t('errors.sessionExpired');
    case 'Auth.TwoFactorAlreadyEnabled':
      return t('errors.twoFactorOn');
    case 'Auth.TwoFactorNotEnabled':
      return t('errors.twoFactorOff');
    case 'Auth.TwoFactorCodeCooldown':
      return t('errors.codeCooldown');
    case 'Auth.TwoFactorContactNotConfirmed':
      return t('errors.contactNotConfirmed');
    case 'Auth.WrongCurrentPassword':
      return t('errors.wrongPassword');
    case 'General.Validation':
      return t('errors.validation');
    case 'General.Forbidden':
    case 'Auth.Forbidden':
    case 'Property.Forbidden':
      return t('errors.forbidden');
    case 'Auth.LastAdministrator':
      return t('errors.lastAdministrator');
    case 'Role.NotFound':
      return t('errors.roleNotFound');
    case 'Role.UserNotFound':
      return t('errors.roleUserNotFound');
    case 'Role.NotAMember':
      return t('errors.roleNotAMember');
    case 'Role.NameTaken':
      return t('errors.roleNameTaken');
    case 'Role.AlreadyMember':
      return t('errors.roleAlreadyMember');
    case 'Role.BuiltInProtected':
      return t('errors.roleBuiltIn');
    case 'Role.LastAdmin':
      return t('errors.roleLastAdmin');
    case 'Role.InvalidName':
    case 'Role.ReservedName':
      return t('errors.roleInvalidName');
    case 'Role.AdminRequired':
      return t('errors.forbidden');
    case 'Tariff.NotFound':
      return t('errors.tariffNotFound');
    case 'General.NotFound':
    case 'Property.NotFound':
    case 'Meter.NotFound':
      return t('errors.notFound');
    case 'Concurrency.Conflict':
    case 'Property.InvalidVersion':
    case 'Auth.ConcurrentRequest':
    case 'Auth.DuplicateRecord':
    case 'Service.ConcurrentRequest':
    case 'Service.DuplicateRecord':
      return t('errors.conflict');
    case 'Auth.ServiceUnavailable':
    case 'Service.Unavailable':
      return t('errors.unavailable');
    case 'Property.AlreadyMember':
      return t('errors.alreadyMember');
    case 'Property.InvalidInvitation':
      return t('errors.invalidInvitation');
    case 'Property.MemberNotFound':
      return t('errors.memberNotFound');
    case 'Property.InvitationNotFound':
      return t('errors.invitationNotFound');
    case 'Property.OwnerCannotLeave':
      return t('errors.ownerCannotLeave');
    case 'Property.CannotRemoveOwner':
    case 'Property.OwnerRoleFixed':
    case 'Property.OwnerRoleNotAssignable':
      return t('errors.ownerProtected');
    case 'Property.TransferTargetNotMember':
    case 'Property.TransferToSelf':
      return t('errors.transferInvalid');
    default:
      break;
  }

  if (err.status === 0) return t('errors.network');
  if (err.status === 401) return t('errors.sessionExpired');
  if (err.status === 403) return t('errors.forbidden');
  if (err.status === 404) return t('errors.notFound');
  if (err.status === 409) return t('errors.conflict');
  if (err.status === 429) return t('errors.tooMany');
  if (err.status >= 500) return t('errors.server');
  return t('errors.generic');
}
