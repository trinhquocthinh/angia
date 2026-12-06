import { unwrapFamilyDek } from '@angia/crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';
import { seedAccount, seedSession } from '@src/shared/test/seedAuthFixtures.js';

describe('E34-S2-T1 (SPEC-086): cấp phát Family DEK khi tạo nhà qua POST /api/families', () => {
  let t: ProfileTestApp;
  beforeAll(async () => {
    t = await startProfileTestApp();
  });
  afterAll(async () => {
    await t?.stop();
  });

  it('SPEC-086: POST /api/families tạo sẵn family_data_keys dek_version=1 active và giải mã được', async () => {
    await t.owner.query(
      `INSERT INTO system_settings(key,value) VALUES('registration_open','true'::jsonb)
       ON CONFLICT(key) DO UPDATE SET value='true'::jsonb`,
    );
    const user = await seedSession(t.owner, await seedAccount(t.owner, { legalAccepted: true }));
    const res = await t.call(user, 'POST', '/api/families', { birthYear: 1985, name: 'Nhà Mới E34' });
    expect(res.status).toBe(201);
    const { id: familyId } = (await res.json()) as { id: string };
    const { rows } = await t.owner.query<{
      dek_version: number;
      state: string;
      wrapping_mode: string;
      kek_id: string;
      wrapped_dek: Buffer;
    }>(`SELECT dek_version,state,wrapping_mode,kek_id,wrapped_dek FROM family_data_keys WHERE family_id=$1`, [
      familyId,
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      dek_version: 1,
      state: 'active',
      wrapping_mode: 'server_kek_v1',
      kek_id: 'k1',
    });
    expect(rows[0]!.wrapped_dek.byteLength).toBe(60);
    expect(
      unwrapFamilyDek(t.masterKeys, {
        familyId,
        dekVersion: 1,
        kekId: rows[0]!.kek_id,
        wrappedDek: rows[0]!.wrapped_dek,
      }).byteLength,
    ).toBe(32);

    const me = await t.call(user, 'GET', '/api/me');
    expect(me.status).toBe(200);
    expect(await me.json()).toMatchObject({ family: { id: familyId }, role: 'main' });
    const rolledBack = await t.call(user, 'POST', '/api/families', { birthYear: 1985, name: 'Nhà Trùng' });
    expect(rolledBack.status).toBe(409);
    expect(
      (await t.owner.query('SELECT count(*)::int n FROM family_data_keys WHERE family_id=$1', [familyId]))
        .rows[0]?.n,
    ).toBe(1);
  });
});
