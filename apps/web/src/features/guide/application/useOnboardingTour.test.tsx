import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CURRENT_SESSION_KEY } from '@src/features/auth/application/useCurrentSession';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import { hasOnboardingFlag, markOnboardingFlag } from './onboardingFlag';
import type { GuideTourRepository } from './ports';
import { useOnboardingTour, type UseOnboardingTourInput } from './useOnboardingTour';

const baseSession: ProfileSession = {
  account: { id: 'acc-1', displayName: 'Lan', isSystemAdmin: false, healthProfileId: null },
  family: { id: 'fam-1', name: 'Nhà Lan', isOwner: true },
  role: 'main',
  csrfToken: 'csrf-token',
  authMethod: 'local',
  hasLocalCredential: true,
  onboardingCompletedAt: null,
  emailStatus: { email: null, emailVerified: false, pendingEmail: null },
  features: { redactionSuggestions: false, localEnrollmentEnabled: false },
};

function stubStorage() {
  const store = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  });
  return store;
}

function mountHook(client: QueryClient, input: UseOnboardingTourInput) {
  let result: ReturnType<typeof useOnboardingTour> | undefined;
  function Probe() {
    result = useOnboardingTour(input);
    return null;
  }
  renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Probe />
    </QueryClientProvider>,
  );
  return result!;
}

describe('useOnboardingTour', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('TC-864: chưa có nhà hoặc chưa có vai trò thì mode là null', () => {
    stubStorage();
    const client = new QueryClient();
    const repo: GuideTourRepository = { completeOnboarding: vi.fn(async () => undefined) };
    const noFamily = mountHook(client, {
      session: { ...baseSession, family: null },
      pathname: '/',
      search: {},
      repository: repo,
      clearReplay: vi.fn(),
    });
    const noRole = mountHook(client, {
      session: { ...baseSession, role: null },
      pathname: '/',
      search: { tour: '1' },
      repository: repo,
      clearReplay: vi.fn(),
    });
    expect(noFamily.mode).toBeNull();
    expect(noFamily.role).toBeNull();
    expect(noRole.mode).toBeNull();
    expect(noRole.role).toBeNull();
    client.clear();
  });

  it('TC-863: thành viên lần đầu vào / bật mode auto; chủ hộ dùng Checklist nên không tự bật popup; ?view=profiles hoặc route khác là null', () => {
    stubStorage();
    const client = new QueryClient();
    const repo: GuideTourRepository = { completeOnboarding: vi.fn(async () => undefined) };
    const memberSession: ProfileSession = { ...baseSession, role: 'member' };

    const ownerHome = mountHook(client, {
      session: baseSession,
      pathname: '/',
      search: {},
      repository: repo,
      clearReplay: vi.fn(),
    });
    expect(ownerHome.mode).toBeNull();
    expect(ownerHome.role).toBe('owner');

    const memberHome = mountHook(client, {
      session: memberSession,
      pathname: '/',
      search: {},
      repository: repo,
      clearReplay: vi.fn(),
    });
    expect(memberHome.mode).toBe('auto');
    expect(memberHome.role).toBe('member');

    const profilesView = mountHook(client, {
      session: memberSession,
      pathname: '/',
      search: { view: 'profiles' },
      repository: repo,
      clearReplay: vi.fn(),
    });
    expect(profilesView.mode).toBeNull();

    const otherRoute = mountHook(client, {
      session: memberSession,
      pathname: '/family/home',
      search: {},
      repository: repo,
      clearReplay: vi.fn(),
    });
    expect(otherRoute.mode).toBeNull();
    client.clear();
  });

  it('TC-865: đã hoàn tất hoặc đã có cờ phiên thì mode null; finish(auto) đặt cờ, gọi API 1 lần và nuốt lỗi mạng', async () => {
    stubStorage();
    const client = new QueryClient();
    const memberSession: ProfileSession = { ...baseSession, role: 'member' };
    client.setQueryData(CURRENT_SESSION_KEY, memberSession);
    const completeOnboarding = vi.fn(async () => {
      throw new Error('Network error');
    });
    const clearReplay = vi.fn();

    const completed = mountHook(client, {
      session: { ...memberSession, onboardingCompletedAt: '2026-11-28T10:00:00.000Z' },
      pathname: '/',
      search: {},
      repository: { completeOnboarding },
      clearReplay,
    });
    expect(completed.mode).toBeNull();

    const active = mountHook(client, {
      session: memberSession,
      pathname: '/',
      search: {},
      repository: { completeOnboarding },
      clearReplay,
    });
    expect(active.mode).toBe('auto');

    await expect(active.finish('auto')).resolves.toBeUndefined();
    expect(hasOnboardingFlag('acc-1')).toBe(true);
    expect(completeOnboarding).toHaveBeenCalledTimes(1);
    expect(completeOnboarding).toHaveBeenCalledWith('csrf-token');
    expect(clearReplay).not.toHaveBeenCalled();
    const cached = client.getQueryData<ProfileSession>(CURRENT_SESSION_KEY);
    expect(cached?.onboardingCompletedAt).not.toBeNull();
    expect(client.getQueryState(CURRENT_SESSION_KEY)?.isInvalidated).toBe(true);

    const afterFlag = mountHook(client, {
      session: memberSession,
      pathname: '/',
      search: {},
      repository: { completeOnboarding },
      clearReplay,
    });
    expect(afterFlag.mode).toBeNull();
    client.clear();
  });

  it('TC-865: ?tour=1 bật mode replay, finish(replay) xóa param và không gọi completeOnboarding', async () => {
    stubStorage();
    markOnboardingFlag('acc-1');
    const client = new QueryClient();
    const completeOnboarding = vi.fn(async () => undefined);
    const clearReplay = vi.fn();

    const replay = mountHook(client, {
      session: { ...baseSession, onboardingCompletedAt: '2026-11-28T10:00:00.000Z' },
      pathname: '/',
      search: { tour: 1 },
      repository: { completeOnboarding },
      clearReplay,
    });
    expect(replay.mode).toBe('replay');
    expect(replay.role).toBe('owner');

    await replay.finish('replay');
    expect(clearReplay).toHaveBeenCalledTimes(1);
    expect(completeOnboarding).not.toHaveBeenCalled();
    client.clear();
  });
});
