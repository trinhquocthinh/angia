import {
  clearPendingInvitation,
  readPendingInvitation,
} from '@src/features/household/application/pendingHouseholdInvitation';
import { readPendingProfileLinkToken } from '@src/features/profiles/application/pendingProfileLinkToken';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { handleRegistrationFailure } from './handleRegistrationFailure';
import { prepareRegistration } from './prepareRegistration';
import { useLegalDocuments } from './useLegalDocuments';
import type { FetchCurrentLegal, RegistrationValues, SubmitRegistration } from './ports';

const LOCAL_FIELDS = ['username', 'password', 'displayName', 'email', 'ageConfirmed', 'legalAgreed'] as const;
const DEFAULT_VALUES: RegistrationValues = {
  username: '',
  password: '',
  displayName: '',
  email: '',
  ageConfirmed: false,
  legalAgreed: false,
};

export function useRegistrationForm(
  submitRegistration: SubmitRegistration,
  fetchLegal: FetchCurrentLegal,
  onSuccess: () => Promise<unknown>,
  onClearInviteCookie?: () => Promise<unknown>,
) {
  const form = useForm<RegistrationValues>({ defaultValues: DEFAULT_VALUES });
  const documents = useLegalDocuments(fetchLegal);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const submit = form.handleSubmit(async (values) => {
    if (!documents.legal || !values.legalAgreed || documents.loading) return;
    setError(null);
    setClosed(false);
    form.clearErrors();
    const invitationToken = readPendingInvitation() ?? undefined;
    const profileLinkToken = readPendingProfileLinkToken() ?? undefined;
    const result = await submitRegistration(
      prepareRegistration(values, documents.legal, invitationToken, profileLinkToken),
    );
    if (result.ok) {
      if (result.data.account.familyId !== null) clearPendingInvitation();
      await onSuccess();
      return;
    }
    await handleRegistrationFailure({
      result,
      invitationToken,
      profileLinkToken,
      onClearInviteCookie,
      allowedFields: LOCAL_FIELDS,
      onFieldError: (field, message) => {
        form.setError(field, { type: 'server', message });
        // Chờ fieldset được bật lại trước khi chuyển focus đến ô lỗi.
        requestAnimationFrame(() => form.setFocus(field));
      },
      onClosed: () => setClosed(true),
      onError: setError,
      onOutdatedLegal: async (current) => {
        form.setValue('legalAgreed', false);
        await documents.refresh(current);
      },
    });
  });
  return {
    form,
    submit,
    legal: documents.legal,
    loadingLegal: documents.loading,
    error: documents.error ?? error,
    closed,
  };
}
