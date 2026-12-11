import type { QueryClient } from '@tanstack/react-query';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import { profileScopeKey } from '@src/features/profiles/application/profileScopeKey';

// Làm mới lịch liều trong tuần và danh sách nhắc theo ngày sau các thay đổi đơn thuốc, đợt thuốc hoặc cài đặt nhắc.
export function invalidateTodayDoses(client: QueryClient, session: ProfileSession | null | undefined) {
  const scope = profileScopeKey(session);
  return Promise.all([
    client.invalidateQueries({ queryKey: [...scope, 'dose-week'] }),
    client.invalidateQueries({ queryKey: [...scope, 'day-reminders'] }),
  ]);
}
