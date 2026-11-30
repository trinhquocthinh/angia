import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedAccount, seedSession } from '@src/shared/test/seedAuthFixtures.js';
import { type AdminTestApp, startAdminTestApp } from '@src/shared/test/startAdminTestApp.js';

describe('API Quản trị hệ thống: đọc danh sách và kiểm soát truy cập', () => {
  let t: AdminTestApp;

  beforeAll(async () => {
    t = await startAdminTestApp();
  });

  afterAll(async () => {
    await t?.stop();
  });

  it('GET families/accounts: liệt kê nhóm và tài khoản (gồm tài khoản chờ), không kèm liên kết hồ sơ', async () => {
    const familyId = await t.seedFamily('Nhà liệt kê');
    const waiting = await seedAccount(t.owner, { displayName: 'Chờ gán' });
    const familiesRes = await t.call(t.admin, 'GET', '/api/admin/families');
    expect(familiesRes.status).toBe(200);
    expect(familiesRes.headers.get('cache-control')).toBe('no-store');
    expect(await familiesRes.json()).toContainEqual(
      expect.objectContaining({ id: familyId, name: 'Nhà liệt kê' }),
    );
    const response = await t.call(t.admin, 'GET', '/api/admin/accounts');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toContainEqual({
      id: waiting,
      displayName: 'Chờ gán',
      isSystemAdmin: false,
      familyId: null,
      role: null,
    });
  });

  it('mọi route đọc /api/admin/* từ chối tài khoản không phải admin và phiên chưa đăng nhập', async () => {
    const main = await seedSession(
      t.owner,
      await seedAccount(t.owner, { familyId: await t.seedFamily(), familyRole: 'main' }),
    );
    const forbidden = [
      await t.call(main, 'GET', '/api/admin/families'),
      await t.call(main, 'GET', '/api/admin/accounts'),
    ];
    expect(forbidden.map((response) => response.status)).toEqual([403, 403]);
    const unauthenticated = [
      await t.app.request('/api/admin/families', { method: 'GET' }),
      await t.app.request('/api/admin/accounts', { method: 'GET' }),
    ];
    expect(unauthenticated.map((response) => response.status)).toEqual([401, 401]);
  });

  it('TC-936: tài khoản không phải admin gọi 3 route ghi cũ vẫn bị chặn bởi requireAdmin trước khi vào handler', async () => {
    const main = await seedSession(
      t.owner,
      await seedAccount(t.owner, { familyId: await t.seedFamily(), familyRole: 'main' }),
    );
    const responses = [
      await t.call(main, 'POST', '/api/admin/families', { name: 'Nhà lạ' }),
      await t.call(main, 'POST', `/api/admin/accounts/${main.accountId}/membership`, {}),
      await t.call(main, 'PATCH', `/api/admin/accounts/${main.accountId}/membership`, { action: 'remove' }),
    ];
    expect(responses.map((response) => response.status)).toEqual([403, 403, 403]);
  });
});
