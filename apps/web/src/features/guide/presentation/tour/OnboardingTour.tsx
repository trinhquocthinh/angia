import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useLocation, useRouter } from '@tanstack/react-router';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import {
  isAtStepDestination,
  isTourAbortedPath,
  resolveStepDestination,
  type TourDestinationTarget,
  type TourRouteContext,
} from '../../application/resolveStepDestination';
import { useOnboardingTour } from '../../application/useOnboardingTour';
import { tourStepsForRole, type TourStep } from '../../domain/tourSteps';
import { createGuideTourRepository } from '../../infrastructure/createGuideTourRepository';
import { findVisibleTourAnchor } from './findVisibleTourAnchor';
import { waitForTourAnchor } from './waitForTourAnchor';

const guideTourRepository = createGuideTourRepository();

function waitForNextFrame(signal: AbortSignal): Promise<void> {
  if (signal.aborted || typeof requestAnimationFrame !== 'function') return Promise.resolve();
  return new Promise((resolve) => {
    let secondFrame = 0;
    const onAbort = () => {
      cancelAnimationFrame(firstFrame);
      cancelAnimationFrame(secondFrame);
      resolve();
    };
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        signal.removeEventListener('abort', onAbort);
        resolve();
      });
    });
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function navigateToTarget(
  router: ReturnType<typeof useRouter>,
  target: TourDestinationTarget,
): Promise<void> {
  switch (target.to) {
    case '/':
      await router.navigate({ to: '/', search: target.search ?? {} });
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
    case '/my-profile':
      await router.navigate({ to: '/my-profile' });
      return;
  }
}

function createPrepareStep(
  router: ReturnType<typeof useRouter>,
  routeContextRef: RefObject<TourRouteContext>,
) {
  return async (step: TourStep, signal: AbortSignal): Promise<Element | null> => {
    const destination = resolveStepDestination(step, routeContextRef.current);
    const currentLocation = router.state.location;
    const currentSearch = currentLocation.search as { view?: unknown } | undefined;
    if (!isAtStepDestination(currentLocation.pathname, currentSearch, destination)) {
      await navigateToTarget(router, destination.target);
      await waitForNextFrame(signal);
    }
    if (signal.aborted || isTourAbortedPath(router.state.location.pathname)) return null;
    if (step.route === 'today' && step.anchor !== null) {
      await waitForTourAnchor(() => findVisibleTourAnchor('today-workspace'), { signal });
    }
    if (signal.aborted || step.anchor === null) return null;
    return waitForTourAnchor(() => findVisibleTourAnchor(step.anchor, destination.selectorOverride), {
      signal,
    });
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
          prepareStep: createPrepareStep(router, routeContextRef),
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
    if (router.state.location.pathname !== '/') return;
    void router.navigate({
      to: '/',
      search: (prev) => (prev.view === 'profiles' ? { view: 'profiles' as const } : {}),
      replace: true,
    });
  }, [router]);

  const { mode, role, finish } = useOnboardingTour({
    session,
    pathname: location.pathname,
    search: location.search as { view?: unknown; tour?: unknown } | undefined,
    repository: guideTourRepository,
    clearReplay,
  });

  const finishRef = useRef(finish);
  const routeContextRef = useRef<TourRouteContext>({
    firstProfileId,
    memberProfileId: session.account.healthProfileId,
  });
  useEffect(() => {
    finishRef.current = finish;
    routeContextRef.current = { firstProfileId, memberProfileId: session.account.healthProfileId };
  }, [finish, firstProfileId, session.account.healthProfileId]);

  useEffect(() => {
    if (!mode || !role) return;
    return launchTourEffect(tourStepsForRole(role), router, routeContextRef, () => {
      void finishRef.current(mode);
    });
  }, [mode, role, router]);

  return null;
}
