import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CURRENT_SESSION_KEY } from '@src/features/auth/application/useCurrentSession';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import { resolveTourRole, type TourRole } from '../domain/tourRole';
import { hasOnboardingFlag, markOnboardingFlag } from './onboardingFlag';
import type { GuideTourRepository } from './ports';

export type TourMode = 'auto' | 'replay' | null;

export interface UseOnboardingTourInput {
  session: ProfileSession;
  pathname: string;
  search: { view?: unknown; tour?: unknown } | undefined;
  repository: GuideTourRepository;
  clearReplay: () => void;
}

export function useOnboardingTour({
  session,
  pathname,
  search,
  repository,
  clearReplay,
}: UseOnboardingTourInput): {
  mode: TourMode;
  role: TourRole | null;
  finish: (activeMode: Exclude<TourMode, null>) => Promise<void>;
} {
  const client = useQueryClient();
  const role = resolveTourRole(session);
  const onTodayHome = (pathname === '/' && search?.view !== 'profiles') || pathname === '/me/week';
  const isReplay = search?.tour === '1' || search?.tour === 1;
  const mode: TourMode =
    !role || !onTodayHome
      ? null
      : isReplay
        ? 'replay'
        : role === 'member' &&
            session.onboardingCompletedAt === null &&
            !hasOnboardingFlag(session.account.id)
          ? 'auto'
          : null;

  const finish = useCallback(
    async (activeMode: Exclude<TourMode, null>) => {
      if (activeMode === 'replay') {
        clearReplay();
        return;
      }
      markOnboardingFlag(session.account.id);
      client.setQueryData<ProfileSession | null>(CURRENT_SESSION_KEY, (current) =>
        current && current.account.id === session.account.id && current.onboardingCompletedAt === null
          ? { ...current, onboardingCompletedAt: new Date().toISOString() }
          : current,
      );
      try {
        await repository.completeOnboarding(session.csrfToken);
      } catch {
        // Không làm gián đoạn trải nghiệm khi mất mạng; cờ phiên đã ngăn lặp trong phiên hiện tại.
      } finally {
        await client.invalidateQueries({ queryKey: CURRENT_SESSION_KEY });
      }
    },
    [clearReplay, client, repository, session.account.id, session.csrfToken],
  );

  return { mode, role, finish };
}
