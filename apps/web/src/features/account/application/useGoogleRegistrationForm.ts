import {
  clearPendingInvitation,
  readPendingInvitation,
} from '@src/features/household/application/pendingHouseholdInvitation';
import type { components } from '@src/shared/api/schema.gen';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { handleRegistrationFailure } from './handleRegistrationFailure';
import { prepareGoogleRegistration, type GoogleRegistrationValues } from './prepareGoogleRegistration';
import type { AccountResult, FetchCurrentLegal } from './ports';
import { useLegalDocuments } from './useLegalDocuments';
import { usePendingGoogleSignup } from './usePendingGoogleSignup';

export type FetchGooglePending = () => Promise<
  AccountResult<components['schemas']['GooglePendingSignupResponse']>
>;
export type SubmitGoogleRegistration = (
  body: components['schemas']['CompleteGoogleSignupRequest'],
) => Promise<AccountResult<components['schemas']['CompleteGoogleSignupResponse']>>;

const GOOGLE_FIELDS = ['displayName', 'ageConfirmed', 'legalAgreed'] as const;

export function useGoogleRegistrationForm(
  fetchPending: FetchGooglePending,
  submitGoogle: SubmitGoogleRegistration,
  fetchLegal: FetchCurrentLegal,
  onSuccess: () => Promise<unknown>,
) {
  const { pending, pendingExpired, loadingPending } = usePendingGoogleSignup(fetchPending);
  const form = useForm<GoogleRegistrationValues>({
    defaultValues: { displayName: pending?.displayName ?? '', ageConfirmed: false, legalAgreed: false },
  });
  useEffect(() => {
    if (pending?.displayName && !form.getValues('displayName') && !form.formState.dirtyFields.displayName)
      form.setValue('displayName', pending.displayName);
  }, [form, pending]);
  const documents = useLegalDocuments(fetchLegal);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const submit = form.handleSubmit(async (values) => {
    if (!documents.legal || !values.legalAgreed || documents.loading || !pending) return;
    setError(null);
    setClosed(false);
    form.clearErrors();
    const invitationToken = readPendingInvitation() ?? undefined;
    const result = await submitGoogle(prepareGoogleRegistration(values, documents.legal, invitationToken));
    if (result.ok) {
      if (result.data.account.familyId !== null) clearPendingInvitation();
      await onSuccess();
      return;
    }
    await handleRegistrationFailure({
      result,
      invitationToken,
      allowedFields: GOOGLE_FIELDS,
      onFieldError: (field, message) => {
        form.setError(field, { type: 'server', message });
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
    pending,
    pendingExpired,
    loadingPending,
    legal: documents.legal,
    loadingLegal: documents.loading,
    error: documents.error ?? error,
    closed,
  };
}
