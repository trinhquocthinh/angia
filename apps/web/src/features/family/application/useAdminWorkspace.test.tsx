import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { useAdminWorkspace } from './useAdminWorkspace';
import type { AdminRepository } from './ports';

const family = { id: 'f', name: 'Nhà An', createdAt: '2026-10-05T00:00:00Z' };
const account = { id: 'a', displayName: 'An', isSystemAdmin: false, familyId: null, role: null };
function repository(): AdminRepository {
  return {
    listFamilies: async () => [family],
    listAccounts: async () => [account],
  };
}
describe('Truy vấn quản trị /admin', () => {
  it('TC-936: chỉ cung cấp hai truy vấn đọc families và accounts, không còn mutation ghi cũ', () => {
    const client = new QueryClient();
    let workspace: ReturnType<typeof useAdminWorkspace> | undefined;
    function Probe() {
      workspace = useAdminWorkspace(repository(), 'csrf');
      return null;
    }
    renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
    expect(Object.keys(workspace ?? {}).sort()).toEqual(['accounts', 'families']);
    client.clear();
  });
  it('không tải danh sách khi chưa có CSRF của phiên admin', () => {
    const client = new QueryClient();
    function Probe() {
      useAdminWorkspace(repository(), null);
      return null;
    }
    renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <Probe />
      </QueryClientProvider>,
    );
    expect(
      client
        .getQueryCache()
        .getAll()
        .every((query) => query.state.fetchStatus === 'idle'),
    ).toBe(true);
    client.clear();
  });
});
