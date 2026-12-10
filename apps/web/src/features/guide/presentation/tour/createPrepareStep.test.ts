import { describe, expect, it, vi } from 'vitest';
import type { TourDestinationTarget, TourRouteContext } from '../../application/resolveStepDestination';
import { tourStepsForRole, type TourAnchor } from '../../domain/tourSteps';
import { createPrepareStep, type TourStepRouter } from './createPrepareStep';

function createFakeRouter(initial: { pathname: string; search?: Record<string, unknown> }) {
  let location: { pathname: string; search: unknown } = {
    pathname: initial.pathname,
    search: initial.search ?? {},
  };
  const navigated: TourDestinationTarget[] = [];
  const router: TourStepRouter = {
    get state() {
      return { location };
    },
    navigate: vi.fn(async (target: TourDestinationTarget) => {
      navigated.push(target);
      if (target.to === '/') {
        location = { pathname: '/', search: target.search ?? {} };
      } else if (target.to === '/profiles/$profileId') {
        location = { pathname: `/profiles/${target.params.profileId}`, search: {} };
      } else {
        location = { pathname: target.to, search: {} };
      }
    }),
  };
  return { router, navigated };
}

describe('createPrepareStep', () => {
  it('TC-863: không chờ today-workspace thừa khi bước thuộc route today dùng neo nav-notifications hoặc nav-account', async () => {
    const memberStep4 = tourStepsForRole('member')[3]!;
    const ownerStep7 = tourStepsForRole('owner')[6]!;
    const expectedElement = { id: 'nav-anchor' } as unknown as Element;

    for (const step of [memberStep4, ownerStep7]) {
      const { router } = createFakeRouter({ pathname: '/', search: {} });
      const findAnchor = vi.fn((_anchor: TourAnchor, _selectorOverride?: string) => expectedElement);
      const waitForAnchor = vi.fn(async (find: () => Element | null) => find());
      const prepareStep = createPrepareStep(
        router,
        { current: { firstProfileId: null, memberProfileId: null } },
        { findAnchor, waitForAnchor, waitFrame: async () => undefined },
      );

      const resolved = await prepareStep(step, new AbortController().signal);

      expect(resolved).toBe(expectedElement);
      expect(waitForAnchor).toHaveBeenCalledTimes(1);
      expect(findAnchor).toHaveBeenCalledTimes(1);
      expect(findAnchor).toHaveBeenCalledWith(step.anchor, undefined);
    }
  });

  it('TC-863: chỉ chờ neo đúng 1 lần khi bước có anchor là today-workspace', async () => {
    const todayStep = tourStepsForRole('member')[1]!;
    const shell = { id: 'profile-home-shell' } as unknown as Element;
    const { router } = createFakeRouter({ pathname: '/', search: {} });
    const findAnchor = vi.fn(() => shell);
    const waitForAnchor = vi.fn(async (find: () => Element | null) => find());
    const prepareStep = createPrepareStep(
      router,
      { current: { firstProfileId: null, memberProfileId: null } },
      { findAnchor, waitForAnchor, waitFrame: async () => undefined },
    );

    const resolved = await prepareStep(todayStep, new AbortController().signal);

    expect(resolved).toBe(shell);
    expect(waitForAnchor).toHaveBeenCalledTimes(1);
    expect(findAnchor).toHaveBeenCalledTimes(1);
    expect(findAnchor).toHaveBeenCalledWith('today-workspace', undefined);
  });

  it('TC-863: thành viên chưa liên kết hồ sơ ở bước member-profile không nhảy sang /my-profile mà dừng tại /?view=profiles', async () => {
    const memberProfileStep = tourStepsForRole('member')[2]!;
    const noticeElement = { id: 'recipient-notice' } as unknown as Element;
    const { router, navigated } = createFakeRouter({ pathname: '/', search: {} });
    const routeContextRef: { current: TourRouteContext } = {
      current: { firstProfileId: null, memberProfileId: null },
    };
    const findAnchor = vi.fn(() => noticeElement);
    const waitForAnchor = vi.fn(async (find: () => Element | null) => find());
    const prepareStep = createPrepareStep(router, routeContextRef, {
      findAnchor,
      waitForAnchor,
      waitFrame: async () => undefined,
    });

    const resolved = await prepareStep(memberProfileStep, new AbortController().signal);

    expect(resolved).toBe(noticeElement);
    expect(navigated).toEqual([{ to: '/', search: { view: 'profiles' } }]);
    expect(router.state.location.pathname).toBe('/');
    expect(findAnchor).toHaveBeenCalledWith(
      'self-profile-tabs',
      'section[aria-labelledby="recipient-notice-title"], .profile-home-shell',
    );
  });
});
