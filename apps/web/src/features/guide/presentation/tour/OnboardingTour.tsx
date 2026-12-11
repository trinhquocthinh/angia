import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useLocation, useRouter } from '@tanstack/react-router';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import type { TourDestinationTarget, TourRouteContext } from '../../application/resolveStepDestination';
import { resolveTourSteps } from '../../application/resolveTourSteps';
import { useOnboardingTour } from '../../application/useOnboardingTour';
import type { TourStep } from '../../domain/tourSteps';
import { createGuideTourRepository } from '../../infrastructure/createGuideTourRepository';
import { createPrepareStep, type TourStepRouter } from './createPrepareStep';

const guideTourRepository = createGuideTourRepository();

async function navigateToTarget(
  router: ReturnType<typeof useRouter>,
  target: TourDestinationTarget,
): Promise<void> {
  switch (target.to) {
    case '/':
      await router.navigate({ to: '/' });
      return;
    case '/profiles':
      await router.navigate({ to: '/profiles' });
      return;
    case '/profiles/$profileId':
      await router.navigate({ to: '/profiles/$profileId', params: target.params });
      return;
    case '/review':
      await router.navigate({ to: '/review' });
      return;
    case '/family/home':
      await router.navigate({ to: '/family/home' });
      return;
    case '/me/week':
      await router.navigate({ to: '/me/week' });
      return;
    case '/me/medications':
      await router.navigate({ to: '/me/medications' });
      return;
  }
}

function createTourStepRouter(router: ReturnType<typeof useRouter>): TourStepRouter {
  return {
    get state() {
      return router.state;
    },
    navigate: (target) => navigateToTarget(router, target),
  };
}

function launchTourEffect(
  steps: TourStep[],
  router: ReturnType<typeof useRouter>,
  routeContextRef: RefObject<TourRouteContext>,
  onFinish: () => void,
) {
  let cancelled = false;
  const frameId = requestAnimationFrame(() => {
    if (cancelled || steps.length === 0) return;
    void Promise.all([import('../../infrastructure/runDriverTour'), import('./tour.css')]).then(
      async ([{ isTourSessionActive, runDriverTour }]) => {
        if (cancelled || isTourSessionActive()) return;
        const stop = await runDriverTour({
          steps,
          prepareStep: createPrepareStep(createTourStepRouter(router), routeContextRef),
          onFinish,
          subscribeLocation: (listener) =>
            router.subscribe('onResolved', () => listener(router.state.location.pathname)),
        });
        if (cancelled) stop();
      },
    );
  });
  return () => {
    cancelled = true;
    cancelAnimationFrame(frameId);
  };
}

export function OnboardingTour({
  session,
  firstProfileId = null,
}: {
  session: ProfileSession;
  firstProfileId?: string | null;
}) {
  const location = useLocation();
  const router = useRouter();
  const clearReplay = useCallback(() => {
    const path = router.state.location.pathname;
    if (path === '/') {
      void router.navigate({ to: '/', search: {}, replace: true });
    } else if (path === '/me/week') {
      void router.navigate({ to: '/me/week', search: {}, replace: true });
    }
  }, [router]);

  const { mode, role, finish } = useOnboardingTour({
    session,
    pathname: location.pathname,
    search: location.search as { view?: unknown; tour?: unknown } | undefined,
    repository: guideTourRepository,
    clearReplay,
  });

  const finishRef = useRef(finish);
  const isMember = session.role === 'member';
  const routeContextRef = useRef<TourRouteContext>({
    firstProfileId,
    memberProfileId: session.account.healthProfileId,
    isMember,
  });
  useEffect(() => {
    finishRef.current = finish;
    routeContextRef.current = {
      firstProfileId,
      memberProfileId: session.account.healthProfileId,
      isMember,
    };
  }, [finish, firstProfileId, isMember, session.account.healthProfileId]);

  const hasTodayShell = session.hasMedicationData !== false && Boolean(session.account.healthProfileId);

  useEffect(() => {
    if (!mode || !role) return;
    return launchTourEffect(resolveTourSteps(role, { hasTodayShell }), router, routeContextRef, () => {
      void finishRef.current(mode);
    });
  }, [hasTodayShell, mode, role, router]);

  return null;
}
