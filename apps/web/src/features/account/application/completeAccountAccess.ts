import { CURRENT_SESSION_KEY } from '@src/features/auth/application/useCurrentSession';
import { takeReminderReturnPath } from '@src/features/myReminders/application/reminderReturnPath';

export async function completeAccountAccess(
  invalidate: (options: { queryKey: typeof CURRENT_SESSION_KEY }) => Promise<unknown>,
  navigate: (options: { to: string; replace: true }) => Promise<unknown>,
) {
  // SPEC-035, SPEC-040: lấy đường dẫn quay lại trước invalidate để không bị AuthBoundary tiêu thụ rồi ghi đè về /.
  const back = takeReminderReturnPath();
  await invalidate({ queryKey: CURRENT_SESSION_KEY });
  await navigate({ to: back ?? '/', replace: true });
}
