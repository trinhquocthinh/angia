import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedAccount, seedSession } from '@src/shared/test/seedAuthFixtures.js';
import { type AdminTestApp, startAdminTestApp } from '@src/shared/test/startAdminTestApp.js';

describe('API Quản trị hệ thống: đọc danh sách và gỡ route ghi cũ (F-01)', () => {
  let t: AdminTestApp;

  const membership = (accountId: string) => `/api/admin/accounts/${accountId}/membership`;

  beforeAll(async () => {
    t = await startAdminTestApp();
  });

  afterAll(async () => {
    await t?.stop();
  });

  it('TC-936: Quản trị hệ thống gọi 3 route ghi cũ SPEC-001→003 đều nhận 404 và không tạo dữ liệu', async () => {
    const familyId = await t.seedFamily('Nhà hiện có');
    const waiting = await seedAccount(t.owner, { displayName: 'Chờ vào nhà' });
    const member = await seedAccount(t.owner, { familyId, familyRole: 'member' });
    const countFamilies = async () =>
      (await t.owner.query(`SELECT count(*)::int AS n FROM families`)).rows[0].n;
    const before = await countFamilies();

    const createRes = await t.call(t.admin, 'POST', '/api/admin/families', { name: 'Nhà mới' });
    const assignRes = await t.call(t.admin, 'POST', membership(waiting), { familyId, role: 'main' });
    const changeRes = await t.call(t.admin, 'PATCH', membership(member), { action: 'remove' });

    expect([createRes.status, assignRes.status, changeRes.status]).toEqual([404, 404, 404]);
    expect(await countFamilies()).toBe(before);
    expect(await t.membershipOf(waiting)).toMatchObject({ family_id: null, family_role: null });
    expect(await t.membershipOf(member)).toMatchObject({ family_id: familyId, family_role: 'member' });
  });

  it('GET /api/admin/families và /api/admin/accounts hoạt động với phiên Quản trị hệ thống', async () => {
    const familyId = await t.seedFamily('Nhà quản trị đọc');
    const accountId = await seedAccount(t.owner, { displayName: 'Người dùng' });

    const familiesRes = await t.call(t.admin, 'GET', '/api/admin/families');
    expect(familiesRes.status).toBe(200);
    expect(familiesRes.headers.get('cache-control')).toBe('no-store');
    expect(await familiesRes.json()).toContainEqual(
      expect.objectContaining({ id: familyId, name: 'Nhà quản trị đọc' }),
    );

    const accountsRes = await t.call(t.admin, 'GET', '/api/admin/accounts');
    expect(accountsRes.status).toBe(200);
    expect(accountsRes.headers.get('cache-control')).toBe('no-store');
    expect(await accountsRes.json()).toContainEqual({
      id: accountId,
      displayName: 'Người dùng',
      isSystemAdmin: false,
      familyId: null,
      role: null,
    });
  });

  it('phiên không phải admin bị từ chối 403 ERR_FORBIDDEN trên các route GET quản trị', async () => {
    const main = await seedSession(
      t.owner,
      await seedAccount(t.owner, { familyId: await t.seedFamily(), familyRole: 'main' }),
    );
    for (const path of ['/api/admin/families', '/api/admin/accounts']) {
      const response = await t.call(main, 'GET', path);
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ error: { code: 'ERR_FORBIDDEN' } });
    }
    const missingRes = await t.call(t.admin, 'POST', membership(randomUUID()), {
      familyId: randomUUID(),
      role: 'main',
    });
    expect(missingRes.status).toBe(404);
  });
});
