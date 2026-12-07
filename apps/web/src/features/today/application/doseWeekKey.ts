import type { ProfileSession } from '@src/features/profiles/application/ports';
import { profileScopeKey } from '@src/features/profiles/application/profileScopeKey';

// Nằm dưới tiền tố hồ sơ để đổi tài khoản, gia đình hay rút đồng thuận đều làm mới.
export function doseWeekQueryKey(session: ProfileSession, from?: string) {
  return [
    ...profileScopeKey(session),
    'dose-week',
    session.role === 'main' ? 'family' : 'self',
    session.account.healthProfileId,
    from ?? 'current',
  ] as const;
}
