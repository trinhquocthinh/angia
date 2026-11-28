import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { MyConsentRepository } from './myConsentPorts';
import type { ProfileSession } from './ports';
import { profileScopeKey } from './profileScopeKey';
import { useMyConsent } from './useMyConsent';
const session: ProfileSession = {
  account: { id: 'a', displayName: 'An', isSystemAdmin: false, healthProfileId: 'p' },
  family: { id: 'f', name: 'Nhà An', isOwner: false },
  role: 'member',
  csrfToken: 'csrf',
  authMethod: 'local',
  hasLocalCredential: true,
  onboardingCompletedAt: '2026-11-01T00:00:00.000Z',
  emailStatus: { email: null, emailVerified: false, pendingEmail: null },
  features: { redactionSuggestions: false, localEnrollmentEnabled: false },
};
const myConsentKey = (s: ProfileSession) => [...profileScopeKey(s), 'my-consent'];
describe('TC-386 — useMyConsent', () => {
  it('rút thành công thì làm mới truy vấn đồng thuận và danh sách hồ sơ', async () => {
    const client = new QueryClient();
    const listKey = [...profileScopeKey(session), 'list'];
    client.setQueryData(listKey, []);
    client.setQueryData(myConsentKey(session), { profile: null });
    const repo = {
      get: vi.fn(),
      withdraw: vi.fn(async () => ({
        consentStatus: 'withdrawn' as const,
        withdrawnAt: '2026-10-24T03:00:00Z',
      })),
    } as unknown as MyConsentRepository;
    let hook: ReturnType<typeof useMyConsent> | undefined;
    function Probe() {
      hook = useMyConsent(repo, session);
      return null;
    }
    renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
    await hook!.withdraw.mutateAsync();
    expect(repo.withdraw).toHaveBeenCalledWith('csrf');
    expect(client.getQueryState(listKey)?.isInvalidated).toBe(true);
    expect(client.getQueryState(myConsentKey(session))?.isInvalidated).toBe(true);
    client.clear();
  });
  it('TC-560: gỡ liên kết làm mới danh sách hồ sơ và cả phiên', async () => {
    const client = new QueryClient();
    const listKey = [...profileScopeKey(session), 'list'];
    client.setQueryData(listKey, []);
    client.setQueryData(['current-session'], session);
    const repo = { get: vi.fn(), withdraw: vi.fn(), unlink: vi.fn(async () => undefined) };
    let hook: ReturnType<typeof useMyConsent> | undefined;
    function Probe() {
      hook = useMyConsent(repo, session);
      return null;
    }
    renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
    await hook!.unlink.mutateAsync();
    expect(repo.unlink).toHaveBeenCalledWith('csrf');
    expect(client.getQueryState(listKey)?.isInvalidated).toBe(true);
    expect(client.getQueryState(['current-session'])?.isInvalidated).toBe(true);
    client.clear();
  });
});
