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
  vi.stubGlobal('sessionStorage', { removeItem });
  vi.mocked(logoutSession).mockResolvedValue();

  const element = AccountLogout({ token: 'csrf' });
  const button = React.Children.toArray(element.props.children).find(
    (child) => React.isValidElement(child) && child.type === 'button',
  ) as React.ReactElement<{ onClick: () => void }>;
  button.props.onClick();

  await vi.waitFor(() => expect(removeItem).toHaveBeenCalledWith('angia.restrictedCsrf'));
  expect(removeItem).toHaveBeenCalledWith('angia.passwordResetBy');
  await vi.waitFor(() => expect(clearSpy).toHaveBeenCalledOnce());
  expect(cancelSpy).toHaveBeenCalled();
  expect(client.getQueryCache().getAll()).toHaveLength(0);
});
