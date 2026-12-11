import type { TourRouteTarget, TourStep } from '../domain/tourSteps';

export interface TourRouteContext {
  firstProfileId: string | null;
  memberProfileId: string | null;
  isMember?: boolean;
}

export type TourDestinationTarget =
  | { to: '/' }
  | { to: '/profiles' }
  | { to: '/profiles/$profileId'; params: { profileId: string } }
  | { to: '/review' }
  | { to: '/family/home' }
  | { to: '/me/week' }
  | { to: '/me/medications' };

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
      return { target: { to: context.isMember ? '/me/week' : '/' } };
    case 'profiles':
      return { target: { to: '/profiles' } };
    case 'profile-features':
      if (context.firstProfileId) {
        return {
          target: { to: '/profiles/$profileId', params: { profileId: context.firstProfileId } },
          selectorOverride: 'nav[aria-label="Các mục hồ sơ"], .profile-bento-card',
        };
      }
      return {
        target: { to: '/profiles' },
        selectorOverride: '.profile-bento-card, .profile-home-shell',
      };
    case 'review':
      return { target: { to: '/review' } };
    case 'household':
      return { target: { to: '/family/home' } };
    case 'member-profile':
      if (context.memberProfileId) {
        return {
          target: { to: '/me/medications' },
          selectorOverride: 'nav[aria-label="Các mục hồ sơ của tôi"], .profile-bento-card',
        };
      }
      return {
        target: { to: '/profiles' },
        selectorOverride: 'section[aria-labelledby="recipient-notice-title"], .profile-home-shell',
      };
  }
}

export function isAtStepDestination(
  pathname: string,
  _search: { view?: unknown } | undefined,
  destination: ResolvedStepDestination,
): boolean {
  const { target } = destination;
  if (target.to === '/profiles/$profileId') {
    const base = `/profiles/${target.params.profileId}`;
    return pathname === base || pathname.startsWith(`${base}/`);
  }
  return pathname === target.to;
}

export function isTourAbortedPath(pathname: string): boolean {
  return TOUR_ABORT_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
