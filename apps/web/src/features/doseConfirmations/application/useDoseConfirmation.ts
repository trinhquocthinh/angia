import { useEffect, useRef, useState } from 'react';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { MedicationRequestError } from '@src/features/medications/application/MedicationRequestError';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import { profileScopeKey } from '@src/features/profiles/application/profileScopeKey';
import { selfProfileKey } from '@src/features/selfProfile/application/selfProfileKey';
import type { DoseAction, DoseConfirmationRepository } from './ports';
import { profileDayRemindersKey } from './profileDayRemindersKey';

// SPEC-046: khóa nút hủy 1,2 giây ngay sau khi bấm "Đã dùng" để tránh chạm đúp.
const UNDO_COOLDOWN_MS = 1200;

function invalidateDoseQueries(client: QueryClient, session: ProfileSession, reminderId: string) {
  return Promise.all(
    [
      ['my-reminder', reminderId],
      [...selfProfileKey(session), 'reminders'],
      profileDayRemindersKey(session),
      [...profileScopeKey(session), 'dose-week'],
    ].map((queryKey) => client.invalidateQueries({ queryKey })),
  );
}

// SPEC-046: giữ khóa nút đến khi đọc lại xong, nên tên người xác nhận luôn là bản do máy chủ trả.
export function useDoseConfirmation(
  repository: DoseConfirmationRepository,
  session: ProfileSession,
  reminderId: string,
) {
  const client = useQueryClient();
  const busy = useRef(false);
  const cooldownRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pending, setPending] = useState<DoseAction | null>(null);
  const [undoCooldown, setUndoCooldown] = useState(false);
  const [failure, setFailure] = useState<{ action: DoseAction; error: MedicationRequestError } | null>(null);
  const clearCooldown = () => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = null;
    cooldownRef.current = false;
    setUndoCooldown(false);
  };
  useEffect(
    () => () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    },
    [],
  );
  const refresh = () => invalidateDoseQueries(client, session, reminderId);
  const run = async (action: DoseAction) => {
    if (busy.current || (action === 'undo' && cooldownRef.current)) return;
    clearCooldown();
    busy.current = true;
    setPending(action);
    setFailure(null);
    try {
      await repository[action](reminderId, session.csrfToken);
      await refresh();
      if (action === 'confirm') {
        cooldownRef.current = true;
        setUndoCooldown(true);
        timerRef.current = setTimeout(clearCooldown, UNDO_COOLDOWN_MS);
      }
    } catch (cause) {
      const error =
        cause instanceof MedicationRequestError
          ? cause
          : new MedicationRequestError('Không thể cập nhật xác nhận. Vui lòng thử lại.', 0);
      setFailure({ action, error });
      if (error.status === 404 || error.status === 422) void refresh();
      if (error.status === 401 || error.status === 403 || error.code === 'ERR_CONSENT_REQUIRED') {
        void client.invalidateQueries({ queryKey: ['current-session'] });
        void client.invalidateQueries({ queryKey: ['profiles'] });
      }
    } finally {
      busy.current = false;
      setPending(null);
    }
  };
  return { pending, undoCooldown, failure, confirm: () => run('confirm'), undo: () => run('undo') };
}
