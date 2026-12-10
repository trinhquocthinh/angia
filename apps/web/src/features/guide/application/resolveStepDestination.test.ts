import { describe, expect, it } from 'vitest';
import { tourStepsForRole } from '../domain/tourSteps';
import { isAtStepDestination, isTourAbortedPath, resolveStepDestination } from './resolveStepDestination';

describe('resolveStepDestination', () => {
  it('TC-863: ánh xạ đúng route đích cho Chủ hộ khi đã có hồ sơ', () => {
    const steps = tourStepsForRole('owner');
    const context = { firstProfileId: 'profile-1', memberProfileId: null };
    const destinations = steps.map((step) => resolveStepDestination(step, context));

    expect(destinations[0]).toEqual({ target: { to: '/' } });
    expect(destinations[1]).toEqual({ target: { to: '/' } });
    expect(destinations[2]).toEqual({ target: { to: '/', search: { view: 'profiles' } } });
    expect(destinations[3]).toEqual({
      target: { to: '/profiles/$profileId', params: { profileId: 'profile-1' } },
      selectorOverride: 'nav[aria-label="Mục lục sức khỏe"]',
    });
    expect(destinations[4]).toEqual({ target: { to: '/review' } });
    expect(destinations[5]).toEqual({ target: { to: '/family/home' } });
    expect(destinations[6]).toEqual({ target: { to: '/' } });
  });

  it('TC-863: khi chưa có hồ sơ nào thì bước profile-features giữ tại /?view=profiles với neo thẻ rỗng', () => {
    const profileFeatureStep = tourStepsForRole('owner')[3]!;
    expect(
      resolveStepDestination(profileFeatureStep, { firstProfileId: null, memberProfileId: null }),
    ).toEqual({
      target: { to: '/', search: { view: 'profiles' } },
      selectorOverride: '.profile-bento-card, .profile-home-shell',
    });
  });

  it('TC-863: thành viên đã liên kết đi tới /my-profile; chưa liên kết giữ tại /?view=profiles với neo RecipientNotice', () => {
    const memberProfileStep = tourStepsForRole('member')[2]!;
    expect(
      resolveStepDestination(memberProfileStep, { firstProfileId: null, memberProfileId: 'self-1' }),
    ).toEqual({
      target: { to: '/my-profile' },
      selectorOverride: 'nav[aria-label="Các mục hồ sơ của tôi"], .profile-bento-card',
    });
    expect(
      resolveStepDestination(memberProfileStep, { firstProfileId: null, memberProfileId: null }),
    ).toEqual({
      target: { to: '/', search: { view: 'profiles' } },
      selectorOverride: 'section[aria-labelledby="recipient-notice-title"], .profile-home-shell',
    });
  });

  it('TC-863: phân biệt chính xác đã ở đúng đích bước hay chưa', () => {
    expect(isAtStepDestination('/', {}, { target: { to: '/' } })).toBe(true);
    expect(isAtStepDestination('/', { view: 'profiles' }, { target: { to: '/' } })).toBe(false);
    expect(
      isAtStepDestination('/', { view: 'profiles' }, { target: { to: '/', search: { view: 'profiles' } } }),
    ).toBe(true);
    expect(
      isAtStepDestination(
        '/profiles/p-1',
        {},
        { target: { to: '/profiles/$profileId', params: { profileId: 'p-1' } } },
      ),
    ).toBe(true);
    expect(isAtStepDestination('/review', {}, { target: { to: '/family/home' } })).toBe(false);
  });

  it('TC-864: nhận diện đúng các đường dẫn thoát tour tự huỷ', () => {
    for (const path of ['/login', '/register', '/waiting', '/invite', '/invite/code-1', '/verify-email']) {
      expect(isTourAbortedPath(path)).toBe(true);
    }
    for (const path of ['/', '/review', '/family/home', '/profiles/p-1', '/my-profile']) {
      expect(isTourAbortedPath(path)).toBe(false);
    }
  });
});
