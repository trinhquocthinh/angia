import type * as ReactQuery from '@tanstack/react-query';
import * as React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { logoutSession } from '@src/features/auth/infrastructure/logoutSession';
import { AccountLogout } from './AccountLogout';

const state = vi.hoisted(() => ({ currentClient: null as ReactQuery.QueryClient | null }));

vi.mock('react', async (original) => ({
  ...(await original<typeof React>()),
  useState: (value: unknown) => [value, vi.fn()],
}));
vi.mock('@tanstack/react-query', async (original) => {
  const actual = await original<typeof ReactQuery>();
  return {
    ...actual,
    useQueryClient: () => {
      state.currentClient ??= new actual.QueryClient();
      return state.currentClient;
    },
  };
});
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn(async () => true) }));
vi.mock('@src/features/auth/infrastructure/logoutSession', () => ({ logoutSession: vi.fn() }));

afterEach(() => {
  state.currentClient?.clear();
  state.currentClient = null;
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('TC-748 & TC-961: đăng xuất xoá sạch QueryClient trong RAM và storage phiên hạn chế', async () => {
  const { QueryClient } = await vi.importActual<typeof ReactQuery>('@tanstack/react-query');
  const client = new QueryClient();
  client.setQueryData(['current-session'], { account: { id: 'acc-1' } });
  client.setQueryData(['profiles', 'fam-1', 'list'], [{ id: 'p1', displayName: 'Bà Ngoại' }]);
  client.setQueryData(['prescriptions', 'p1'], [{ id: 'rx1', diagnosis: 'Tăng huyết áp' }]);
  state.currentClient = client;

  const cancelSpy = vi.spyOn(client, 'cancelQueries');
  const clearSpy = vi.spyOn(client, 'clear');
  const removeItem = vi.fn();
  const localStore = new Map<string, string>([
    ['angia-large-text', 'true'],
    ['angia-theme', 'dark'],
    ['other-key', 'pii'],
  ]);
  vi.stubGlobal('sessionStorage', { removeItem });
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => localStore.get(k) ?? null,
    setItem: (k: string, v: string) => {
      localStore.set(k, v);
    },
    removeItem: (k: string) => {
      localStore.delete(k);
    },
    clear: () => {
      localStore.clear();
    },
  });
  vi.mocked(logoutSession).mockImplementation(async () => {
    // Mô phỏng trình duyệt xóa sạch localStorage khi nhận Clear-Site-Data: "storage".
    localStore.clear();
  });

  const element = AccountLogout({ token: 'csrf' });
  const button = React.Children.toArray(element.props.children).find(
    (child) => React.isValidElement(child) && child.type === 'button',
  ) as React.ReactElement<{ onClick: () => void }>;
  button.props.onClick();

  await vi.waitFor(() => expect(clearSpy).toHaveBeenCalledOnce());
  expect(removeItem).toHaveBeenCalledWith('angia.restrictedCsrf');
  expect(removeItem).toHaveBeenCalledWith('angia.passwordResetBy');
  expect(localStore.get('angia-large-text')).toBe('true');
  expect(localStore.get('angia-theme')).toBe('dark');
  expect(localStore.has('other-key')).toBe(false);
  expect(cancelSpy).toHaveBeenCalled();
  expect(client.getQueryCache().getAll()).toHaveLength(0);
});
