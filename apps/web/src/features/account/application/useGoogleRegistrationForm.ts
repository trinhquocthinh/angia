import {
  clearPendingInvitation,
  readPendingInvitation,
} from '@src/features/household/application/pendingHouseholdInvitation';
import { readPendingProfileLinkToken } from '@src/features/profiles/application/pendingProfileLinkToken';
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

function useInviteRestore(restoreInvite?: (signal?: AbortSignal) => Promise<unknown>): void {
  const [, setInviteRestored] = useState(0);
  useEffect(() => {
    if (!restoreInvite) return;
    const controller = new AbortController();
    void restoreInvite(controller.signal).then(() => {
      if (!controller.signal.aborted) setInviteRestored((n) => n + 1);
    });
    return () => controller.abort();
  }, [restoreInvite]);
}

function useSyncPendingDisplayName(
  form: ReturnType<typeof useForm<GoogleRegistrationValues>>,
  displayName?: string,
) {
  useEffect(() => {
    if (displayName && !form.getValues('displayName') && !form.formState.dirtyFields.displayName) {
      form.setValue('displayName', displayName);
    }
  }, [form, displayName]);
}

function googleFieldError(form: ReturnType<typeof useForm<GoogleRegistrationValues>>) {
  return (field: (typeof GOOGLE_FIELDS)[number], message: string) => {
    form.setError(field, { type: 'server', message });
    requestAnimationFrame(() => form.setFocus(field));
  };
}

export function useGoogleRegistrationForm(
  fetchPending: FetchGooglePending,
  submitGoogle: SubmitGoogleRegistration,
  fetchLegal: FetchCurrentLegal,
  onSuccess: () => Promise<unknown>,
  restoreInvite?: (signal?: AbortSignal) => Promise<unknown>,
  onClearInviteCookie?: () => Promise<unknown>,
) {
  const { pending, pendingExpired, loadingPending } = usePendingGoogleSignup(fetchPending);
  useInviteRestore(restoreInvite);
  const form = useForm<GoogleRegistrationValues>({
    defaultValues: { displayName: pending?.displayName ?? '', ageConfirmed: false, legalAgreed: false },
  });
  useSyncPendingDisplayName(form, pending?.displayName);
  const documents = useLegalDocuments(fetchLegal);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const submit = form.handleSubmit(async (values) => {
    if (!documents.legal || !values.legalAgreed || documents.loading || !pending) return;
    setError(null);
    setClosed(false);
    form.clearErrors();
    const invitationToken = readPendingInvitation() ?? undefined;
    const profileLinkToken = readPendingProfileLinkToken() ?? undefined;
    const result = await submitGoogle(
      prepareGoogleRegistration(values, documents.legal, invitationToken, profileLinkToken),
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
      allowedFields: GOOGLE_FIELDS,
      onFieldError: googleFieldError(form),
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
