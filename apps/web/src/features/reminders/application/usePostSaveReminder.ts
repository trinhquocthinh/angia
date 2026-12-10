import { useEffect, useMemo, useRef, useState } from 'react';
import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MedicationRequestError } from '@src/features/medications/application/MedicationRequestError';
import { profileScopeKey } from '@src/features/profiles/application/profileScopeKey';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import type { DoseSlotForm } from './doseSlotForm';
import type { DoseSlotRepository, DoseSlotTimes } from './ports';
import {
  buildPostSaveReminderPlan,
  type PostSavePrescriptionItem,
  validatePostSaveReminderSubmission,
} from './postSaveReminderPlan';
import type { ReminderRecipientRepository } from './recipientPorts';

type Params = {
  profile: ProfileListItem;
  session: ProfileSession;
  items: readonly PostSavePrescriptionItem[];
  doseSlotsRepo: DoseSlotRepository;
  recipientsRepo: ReminderRecipientRepository;
  onSkip: () => void;
};

type SavePayload = { slots: DoseSlotTimes; recipientAccountIds: string[] | null };

async function handleReminderSaveError(client: QueryClient, error: unknown) {
  if (!(error instanceof MedicationRequestError)) return;
  if (error.status === 401 || error.status === 403 || error.code === 'ERR_CONSENT_REQUIRED') {
    await client.invalidateQueries({ queryKey: ['current-session'] });
    await client.invalidateQueries({ queryKey: ['profiles'] });
  }
}

function useSaveReminderMutation(
  client: QueryClient,
  params: Pick<Params, 'profile' | 'session' | 'doseSlotsRepo' | 'recipientsRepo'>,
  slotsKey: readonly unknown[],
  recipientsKey: readonly unknown[],
  onSaved: () => void,
) {
  const { profile, session, doseSlotsRepo, recipientsRepo } = params;
  return useMutation({
    retry: false,
    mutationFn: async ({ slots, recipientAccountIds }: SavePayload) => {
      const nextSlots = await doseSlotsRepo.save(profile.id, slots, session.csrfToken);
      client.setQueryData(slotsKey, nextSlots);
      if (recipientAccountIds !== null) {
        const nextRecipients = await recipientsRepo.save(profile.id, recipientAccountIds, session.csrfToken);
        client.setQueryData(recipientsKey, nextRecipients);
      }
    },
    onSuccess: async () => {
      onSaved();
      await client.invalidateQueries({ queryKey: [...profileScopeKey(session), 'dose-week'] });
    },
    onError: (error) => handleReminderSaveError(client, error),
  });
}

function useReminderSettingQueries(params: Params) {
  const { profile, session, doseSlotsRepo, recipientsRepo } = params;
  const slotsKey = ['dose-slots', session.account.id, session.family?.id, profile.id] as const;
  const recipientsKey = ['reminder-recipients', session.account.id, session.family?.id, profile.id] as const;
  const enabled = session.role === 'main' && profile.consentStatus === 'confirmed';
  const slotsQuery = useQuery({
    queryKey: slotsKey,
    enabled,
    retry: false,
    queryFn: ({ signal }) => doseSlotsRepo.get(profile.id, signal),
  });
  const recipientsQuery = useQuery({
    queryKey: recipientsKey,
    enabled,
    retry: false,
    queryFn: ({ signal }) => recipientsRepo.get(profile.id, signal),
  });
  return { slotsKey, recipientsKey, enabled, slotsQuery, recipientsQuery };
}

// Tải song song khung giờ & người nhận, tự bỏ qua nếu đã đủ lịch nhắc; lưu gộp khung giờ và chỉ PUT người nhận ở nhánh 3.
export function usePostSaveReminder(params: Params) {
  const { profile, session, items, onSkip } = params;
  const client = useQueryClient();
  const skippedRef = useRef(false);
  const [prompted, setPrompted] = useState(false);
  const [saved, setSaved] = useState(false);
  const [validation, setValidation] = useState<{ error: string | null; slot: string | null }>({
    error: null,
    slot: null,
  });
  const { slotsKey, recipientsKey, enabled, slotsQuery, recipientsQuery } = useReminderSettingQueries(params);
  const plan = useMemo(
    () =>
      slotsQuery.data && recipientsQuery.data
        ? buildPostSaveReminderPlan({
            profile,
            session,
            items,
            savedSlots: slotsQuery.data,
            recipientsData: recipientsQuery.data,
          })
        : null,
    [items, profile, recipientsQuery.data, session, slotsQuery.data],
  );
  if (plan?.shouldPrompt && !prompted) setPrompted(true);
  useEffect(() => {
    if (!skippedRef.current && !prompted && !saved && (!enabled || (plan && !plan.shouldPrompt))) {
      skippedRef.current = true;
      onSkip();
    }
  }, [enabled, onSkip, plan, prompted, saved]);
  const mutation = useSaveReminderMutation(client, params, slotsKey, recipientsKey, () => setSaved(true));
  const submit = (form: DoseSlotForm, selectedRecipients: string[]) => {
    if (!plan) return;
    const check = validatePostSaveReminderSubmission({ plan, form, selectedRecipients });
    if (!check.ok) return setValidation({ error: check.message, slot: check.slot ?? null });
    setValidation({ error: null, slot: null });
    mutation.mutate({ slots: check.slots, recipientAccountIds: check.recipientAccountIds });
  };
  return {
    slotsQuery,
    recipientsQuery,
    plan,
    prompted,
    saved,
    pending: mutation.isPending,
    error: validation.error ?? mutation.error?.message ?? null,
    invalidSlot: validation.slot,
    submit,
    clearValidation: () => setValidation({ error: null, slot: null }),
  };
}
