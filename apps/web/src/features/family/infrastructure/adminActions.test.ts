import createClient from 'openapi-fetch';
import { describe, expect, it } from 'vitest';
import type { paths } from '@src/shared/api/schema.gen';
import { createAdminRepository } from './createAdminRepository';

function harness(status = 200, body?: unknown) {
  const requests: Request[] = [];
  const client = createClient<paths>({
    baseUrl: 'http://localhost',
    credentials: 'same-origin',
    fetch: async (request) => {
      requests.push(request);
      const data = request.url.endsWith('/families')
        ? [{ id: '11111111-1111-4111-8111-111111111111', name: 'Nhà An', createdAt: '2026-10-05T00:00:00Z' }]
        : [
            {
              id: '22222222-2222-4222-8222-222222222222',
              displayName: 'An',
              isSystemAdmin: false,
              familyId: '11111111-1111-4111-8111-111111111111',
              role: 'main',
            },
          ];
      return Response.json(body ?? data, { status });
    },
  });
  return { repository: createAdminRepository(client), requests };
}

describe('TC-936: kho đọc quản trị qua hợp đồng HTTP thật', () => {
  it('TC-936: gọi đúng GET /api/admin/families và GET /api/admin/accounts với credentials same-origin', async () => {
    const { repository, requests } = harness();
    expect(Object.keys(repository).sort()).toEqual(['listAccounts', 'listFamilies']);
    const families = await repository.listFamilies();
    const accounts = await repository.listAccounts();
    expect(families).toHaveLength(1);
    expect(accounts).toHaveLength(1);
    expect(requests.map((r) => [r.method, new URL(r.url).pathname, r.credentials])).toEqual([
      ['GET', '/api/admin/families', 'same-origin'],
      ['GET', '/api/admin/accounts', 'same-origin'],
    ]);
  });

  it.each([401, 403, 500])('phản hồi %s không được coi là thành công', async (status) => {
    const { repository } = harness(status, { error: { code: 'ERR_INTERNAL', message: 'SQL secret' } });
    await expect(repository.listFamilies()).rejects.toMatchObject({ status });
    await expect(repository.listFamilies()).rejects.not.toThrow('SQL secret');
  });

  it('200 thiếu dữ liệu không được coi là thành công', async () => {
    const client = createClient<paths>({
      baseUrl: 'http://localhost',
      fetch: async () => new Response(null),
    });
    await expect(createAdminRepository(client).listFamilies()).rejects.toThrow();
  });
});
