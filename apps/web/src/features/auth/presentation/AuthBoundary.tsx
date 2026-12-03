import { readPendingInvitation } from '@src/features/household/application/pendingHouseholdInvitation';
import {
  ENROLL_LATER_KEY,
  ENROLL_REAUTH_KEY,
  readAccountStorage,
} from '@src/features/account/application/accountSessionStorage';
import { enrollmentStage } from '@src/features/account/application/enrollmentStage';
import type { components } from '@src/shared/api/schema.gen';
import { resolveEnrollmentRedirect } from '../application/resolveEnrollmentRedirect';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import {
  isReturnPath,
  saveReminderReturnPath,
  takeReminderReturnPath,
} from '@src/features/myReminders/application/reminderReturnPath';
import { resolveSessionRedirect } from '../application/resolveSessionRedirect';
import { CURRENT_SESSION_KEY, useCurrentSession } from '../application/useCurrentSession';
import { fetchCurrentSession } from '../infrastructure/fetchCurrentSession';
import { SessionStatus } from './components/SessionStatus';

const activeAccountByClient = new WeakMap<QueryClient, string | null>();

function syncSessionCacheScope(
  cache: QueryClient,
  sessionData: components['schemas']['MeContextResponse'] | null,
): void {
  const nextAccountId = sessionData?.account.id ?? null;
  const previousAccountId = activeAccountByClient.get(cache) ?? null;
  if (previousAccountId !== null && previousAccountId !== nextAccountId) {
    cache.clear();
    cache.setQueryData(CURRENT_SESSION_KEY, sessionData);
  }
  activeAccountByClient.set(cache, nextAccountId);
}

export function AuthBoundary({ children }: { children: ReactNode }) {
  const cache = useQueryClient();
  const session = useCurrentSession(fetchCurrentSession);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const pushCsrf = session.data?.family ? session.data.csrfToken : null;
  useEffect(() => {
    const controller = new AbortController();
    if (pushCsrf)
      void import('@src/features/pushSubscriptions/infrastructure/syncBrowserPush')
        .then(({ syncBrowserPush }) => syncBrowserPush(pushCsrf, controller.signal))
        .then(() => {
          if (!controller.signal.aborted)
            void cache.invalidateQueries({ queryKey: ['push-config', pushCsrf] });
        })
        .catch(() => undefined);
    return () => controller.abort();
  }, [pushCsrf, cache]);
  const destination = session.isSuccess
    ? resolveSessionRedirect(session.data, pathname, readPendingInvitation() !== null)
    : null;

  const hasFamily = Boolean(session.data?.family);

  useEffect(() => {
    if (session.isSuccess) syncSessionCacheScope(cache, session.data);
    const invitation = session.isSuccess
      ? resolveEnrollmentRedirect(
          session.data,
          pathname,
          readAccountStorage(ENROLL_LATER_KEY) === '1',
          enrollmentStage(readAccountStorage(ENROLL_REAUTH_KEY), Date.now()) !== 'unverified',
        )
      : null;
    if (invitation && destination !== '/invite') {
      void navigate({ to: invitation, replace: true });
      return;
    }
    // SPEC-035, SPEC-040: mở link khi chưa đăng nhập → nhớ đường dẫn (không có fragment); OIDC xong quay về / rồi khôi phục.
    if (destination === '/login' && isReturnPath(pathname)) saveReminderReturnPath(pathname);
    if (destination) {
      void navigate({ to: destination, replace: true });
      return;
    }
    const back = hasFamily && pathname === '/' ? takeReminderReturnPath() : null;
    if (back) void navigate({ to: back, replace: true });
  }, [cache, destination, hasFamily, pathname, navigate, session.isSuccess, session.data]);

  if (session.isPending || (session.isError && session.isFetching) || destination) {
    return <SessionStatus state="loading" />;
  }
  if (session.isError) {
    return <SessionStatus state="error" onRetry={() => void session.refetch()} />;
  }
  return children;
}
