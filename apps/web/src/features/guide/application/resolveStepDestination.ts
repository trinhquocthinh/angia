import type { TourRouteTarget, TourStep } from '../domain/tourSteps';

export interface TourRouteContext {
  firstProfileId: string | null;
  memberProfileId: string | null;
}

export type TourDestinationTarget =
  | { to: '/'; search?: { view: 'profiles' } }
  | { to: '/profiles/$profileId'; params: { profileId: string } }
  | { to: '/review' }
  | { to: '/family/home' }
  | { to: '/my-profile' };

export interface ResolvedStepDestination {
  target: TourDestinationTarget;
  selectorOverride?: string;
}

const TOUR_ABORT_PREFIXES = ['/login', '/register', '/waiting', '/invite', '/verify-email'] as const;

export function resolveStepDestination(
  step: Pick<TourStep, 'route'>,
  context: TourRouteContext,
): ResolvedStepDestination {
  const route: TourRouteTarget = step.route;
  switch (route) {
    case 'today':
      return { target: { to: '/' } };
    case 'profiles':
      return { target: { to: '/', search: { view: 'profiles' } } };
    case 'profile-features':
      if (context.firstProfileId) {
        return {
          target: { to: '/profiles/$profileId', params: { profileId: context.firstProfileId } },
          selectorOverride: 'nav[aria-label="Mục lục sức khỏe"]',
        };
      }
      return {
        target: { to: '/', search: { view: 'profiles' } },
        selectorOverride: '.profile-bento-card, .profile-home-shell',
      };
    case 'review':
      return { target: { to: '/review' } };
    case 'household':
      return { target: { to: '/family/home' } };
    case 'member-profile':
      if (context.memberProfileId) {
        return {
          target: { to: '/my-profile' },
          selectorOverride: 'nav[aria-label="Các mục hồ sơ của tôi"], .profile-bento-card',
        };
      }
      return {
        target: { to: '/', search: { view: 'profiles' } },
        selectorOverride: 'section[aria-labelledby="recipient-notice-title"], .profile-home-shell',
      };
  }
}

export function isAtStepDestination(
  pathname: string,
  search: { view?: unknown } | undefined,
  destination: ResolvedStepDestination,
): boolean {
  const { target } = destination;
  if (target.to === '/') {
    const wantsProfiles = target.search?.view === 'profiles';
    return pathname === '/' && (wantsProfiles ? search?.view === 'profiles' : search?.view !== 'profiles');
  }
  if (target.to === '/profiles/$profileId') {
    return pathname === `/profiles/${target.params.profileId}`;
  }
  return pathname === target.to;
}

export function isTourAbortedPath(pathname: string): boolean {
  return TOUR_ABORT_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
