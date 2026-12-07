import { useQuery } from '@tanstack/react-query';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import { useSelfRecovery } from '@src/features/selfProfile/application/useSelfRecovery';
import { doseWeekQueryKey } from './doseWeekKey';
import type { TodayRepository } from './ports';

export function useDoseWeek(repository: TodayRepository, session: ProfileSession, from?: string) {
  const main = session.role === 'main';
  const enabled = Boolean(session.family && (main || session.account.healthProfileId));
  const query = useQuery({
    queryKey: doseWeekQueryKey(session, from),
    enabled,
    retry: false,
    queryFn: ({ signal }) => {
      if (!enabled) return Promise.reject(new Error('Không có quyền đọc liều trong tuần.'));
      return main ? repository.getFamilyWeek(from, signal) : repository.getSelfWeek(from, signal);
    },
  });
  useSelfRecovery(session, enabled ? query.error : null);
  return { ...query, enabled, data: enabled ? query.data : undefined };
}
