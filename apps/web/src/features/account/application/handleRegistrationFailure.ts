import { clearPendingInvitation } from '@src/features/household/application/pendingHouseholdInvitation';
import { accountErrorMessage } from './accountErrorMessage';
import type { AccountFailure } from './ports';
import { registrationErrorField } from './registrationErrorField';
import { registrationInvitationErrorMessage } from './registrationInvitationErrorMessage';

const STALE_INVITATION_CODES = ['ERR_NOT_FOUND', 'ERR_REGISTRATION_CLOSED', 'ERR_DELETION_PENDING'];

export async function handleRegistrationFailure<TField extends string>({
  result,
  invitationToken,
  allowedFields,
  onFieldError,
  onClosed,
  onError,
  onOutdatedLegal,
}: {
  result: AccountFailure;
  invitationToken: string | undefined;
  allowedFields: readonly TField[];
  onFieldError: (field: TField, message: string) => void;
  onClosed: () => void;
  onError: (message: string) => void;
  onOutdatedLegal: (current: unknown) => Promise<void>;
}) {
  if (invitationToken && STALE_INVITATION_CODES.includes(result.code)) clearPendingInvitation();
  const message =
    (invitationToken && registrationInvitationErrorMessage(result.code)) || accountErrorMessage(result.code);
  const rawField = registrationErrorField(result);
  const matched = rawField && allowedFields.includes(rawField as TField) ? (rawField as TField) : null;
  if (matched) {
    onFieldError(matched, message);
    return;
  }
  if (result.code === 'ERR_REGISTRATION_CLOSED') {
    onClosed();
    return;
  }
  onError(message);
  if (result.code === 'ERR_LEGAL_VERSION_OUTDATED') await onOutdatedLegal(result.current);
}
