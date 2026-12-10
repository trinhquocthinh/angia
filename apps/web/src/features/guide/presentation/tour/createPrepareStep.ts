import type { RefObject } from 'react';
import {
  isAtStepDestination,
  isTourAbortedPath,
  resolveStepDestination,
  type TourDestinationTarget,
  type TourRouteContext,
} from '../../application/resolveStepDestination';
import type { TourAnchor, TourStep } from '../../domain/tourSteps';
import { findVisibleTourAnchor } from './findVisibleTourAnchor';
import { waitForTourAnchor, type WaitForTourAnchorOptions } from './waitForTourAnchor';

export interface TourStepRouter {
  state: { location: { pathname: string; search: unknown } };
  navigate: (target: TourDestinationTarget) => Promise<void>;
}

export interface PrepareStepDeps {
  findAnchor?: (anchor: TourAnchor, selectorOverride?: string) => Element | null;
  waitForAnchor?: (find: () => Element | null, options?: WaitForTourAnchorOptions) => Promise<Element | null>;
  waitFrame?: (signal: AbortSignal) => Promise<void>;
}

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

export function createPrepareStep(
  router: TourStepRouter,
  routeContextRef: RefObject<TourRouteContext>,
  deps: PrepareStepDeps = {},
) {
  const findAnchor = deps.findAnchor ?? findVisibleTourAnchor;
  const waitForAnchor = deps.waitForAnchor ?? waitForTourAnchor;
  const waitFrame = deps.waitFrame ?? waitForNextFrame;

  return async (step: TourStep, signal: AbortSignal): Promise<Element | null> => {
    const destination = resolveStepDestination(step, routeContextRef.current);
    const currentLocation = router.state.location;
    const currentSearch = currentLocation.search as { view?: unknown } | undefined;
    if (!isAtStepDestination(currentLocation.pathname, currentSearch, destination)) {
      await router.navigate(destination.target);
      await waitFrame(signal);
    }
    if (signal.aborted || isTourAbortedPath(router.state.location.pathname)) return null;
    if (signal.aborted || step.anchor === null) return null;
    return waitForAnchor(() => findAnchor(step.anchor, destination.selectorOverride), {
      signal,
    });
  };
}
