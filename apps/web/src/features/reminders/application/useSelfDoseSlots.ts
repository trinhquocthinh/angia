import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MedicationRequestError } from '@src/features/medications/application/MedicationRequestError';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import { invalidateTodayDoses } from '@src/features/today/application/invalidateTodayDoses';
import type { DoseSlotTimes, SelfDoseSlotRepository } from './ports';

// SPEC-025 / BR-005 ngoại lệ 4: tài khoản liên kết đọc và tự chỉnh khung giờ nhắc của hồ sơ mình.
export function useSelfDoseSlots(repository: SelfDoseSlotRepository, session: ProfileSession) {
  const client = useQueryClient();
  const profileId = session.account.healthProfileId;
  const key = ['self-dose-slots', session.account.id, session.family?.id, profileId] as const;
  const query = useQuery({
    queryKey: key,
    enabled: Boolean(session.family && profileId),
    retry: false,
    queryFn: ({ signal }) => repository.get(signal),
  });
  const save = useMutation({
    retry: false,
    mutationFn: (slots: DoseSlotTimes) => repository.save(slots, session.csrfToken),
    onSuccess: async (saved) => {
      client.setQueryData(key, saved);
      await invalidateTodayDoses(client, session);
    },
    onError: async (error) => {
      if (!(error instanceof MedicationRequestError)) return;
      if (error.status === 401 || error.status === 403 || error.code === 'ERR_CONSENT_REQUIRED') {
        await client.invalidateQueries({ queryKey: ['current-session'] });
      }
    },
  });
  return { query, save };
}
