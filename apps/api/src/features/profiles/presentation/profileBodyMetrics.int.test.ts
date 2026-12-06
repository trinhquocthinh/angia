import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { HealthProfile, ProfileListItem } from '@angia/contracts';
import { expectCrossFamilyDenied } from '@src/shared/test/expectCrossFamilyDenied.js';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';
import { loadTestFamilyCrypto } from '@src/shared/test/seedFamilyCryptoHelpers.js';
import { openNullableNumeric } from '@src/shared/crypto/clinicalCryptoHelpers.js';

const base = '/api/health-profiles';
const consent = { kind: 'attestation', attestation: true, basis: 'self', respondentName: 'Mẹ' };
const now = () => new Date();

describe('Chỉ số cơ thể: ghi, mã hóa và phân quyền', () => {
  let t: ProfileTestApp;
  beforeAll(async () => {
    t = await startProfileTestApp(undefined, { now });
  });
  afterAll(async () => {
    await t?.stop();
  });
  const setup = async () => {
    const familyId = await t.family();
    return { familyId, main: await t.session(familyId) };
  };
  const row = async (id: string) =>
    (await t.owner.query('SELECT * FROM health_profiles WHERE id=$1', [id])).rows[0];

  it.each([
    { heightCm: 30, weightKg: 1 },
    { heightCm: 250, weightKg: 300 },
    { heightCm: 165.5, weightKg: 58.4 },
    { heightCm: null, weightKg: null },
    {},
  ])('TC-964: tạo chỉ số ở mọi độ tuổi %j', async (metrics) => {
    const { main } = await setup();
    const response = await t.call(main, 'POST', base, {
      displayName: 'Bé',
      birthYear: 2020,
      consent,
      ...metrics,
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ heightCm: null, weightKg: null, ...metrics });
  });
  it.each([
    { heightCm: 29.9 },
    { heightCm: 250.1 },
    { weightKg: 0.9 },
    { weightKg: 300.1 },
    { heightCm: 165.25 },
    { weightKg: 58.15 },
  ])('TC-965: từ chối tạo và sửa chỉ số sai %j', async (metrics) => {
    const { main, familyId } = await setup();
    const created = await t.call(main, 'POST', base, { displayName: 'Mẹ', birthYear: 1950, consent });
    const profile = (await created.json()) as HealthProfile;
    const before = await row(profile.id);
    for (const [method, path, body] of [
      ['POST', base, { displayName: 'Mẹ', birthYear: 1950, consent, ...metrics }],
      ['PATCH', `${base}/${profile.id}`, metrics],
    ] as const) {
      const response = await t.call(main, method, path, body);
      expect(response.status).toBe(422);
      expect(await response.json()).toMatchObject({ error: { code: 'ERR_VALIDATION' } });
    }
    expect(await row(profile.id)).toEqual(before);
    expect(
      (await t.owner.query('SELECT count(*)::int n FROM health_profiles WHERE family_id=$1', [familyId]))
        .rows[0].n,
    ).toBe(1);
  });
  it('TC-969: sửa, xóa trên trẻ confirmed; mọi trạng thái chưa confirmed bị chặn', async () => {
    const { main } = await setup();
    const profile = (await (
      await t.call(main, 'POST', base, { displayName: 'Bé', birthYear: 2020, consent })
    ).json()) as HealthProfile;
    const path = `${base}/${profile.id}`;
    expect(await (await t.call(main, 'PATCH', path, { heightCm: 100.5, weightKg: 20 })).json()).toMatchObject(
      { heightCm: 100.5, weightKg: 20, vitalsEnabled: null },
    );
    expect(await (await t.call(main, 'PATCH', path, { heightCm: null })).json()).toMatchObject({
      heightCm: null,
      weightKg: 20,
    });
    for (const status of ['pending', 'invited', 'declined', 'withdrawn']) {
      await t.owner.query(
        'UPDATE health_profiles SET consent_status=$2, consent_withdrawn_at=now() WHERE id=$1',
        [profile.id, status],
      );
      const before = await row(profile.id);
      const response = await t.call(main, 'PATCH', path, { weightKg: null });
      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({ error: { code: 'ERR_CONSENT_REQUIRED' } });
      expect(await row(profile.id)).toEqual(before);
    }
    expect(
      (
        await t.owner.query('SELECT count(*)::int n FROM measurements WHERE health_profile_id=$1', [
          profile.id,
        ])
      ).rows[0].n,
    ).toBe(0);
  });
  it('TC-970: member bị chặn và truy cập chéo gia đình không phân biệt ID thiếu', async () => {
    const { main, familyId } = await setup();
    const outsider = await t.session(await t.family());
    const member = await t.session(familyId, 'member');
    const profile = (await (
      await t.call(main, 'POST', base, { displayName: 'Mẹ', birthYear: 1950, consent })
    ).json()) as HealthProfile;
    const before = await row(profile.id);
    await expectCrossFamilyDenied(
      () => t.call(outsider, 'PATCH', `${base}/${profile.id}`, { heightCm: 160 }),
      () => t.call(outsider, 'PATCH', `${base}/${randomUUID()}`, { heightCm: 160 }),
    );
    expect((await t.call(member, 'PATCH', `${base}/${profile.id}`, { heightCm: 160 })).status).toBe(403);
    expect(
      (await t.call(member, 'POST', base, { displayName: 'Mẹ', birthYear: 1950, consent, heightCm: 160 }))
        .status,
    ).toBe(403);
    const list = (await (await t.call(outsider, 'GET', base)).json()) as ProfileListItem[];
    expect(list.some((p) => p.id === profile.id)).toBe(false);
    expect(await row(profile.id)).toEqual(before);
  });
  it('TC-971: lưu enc1 và AAD ngăn tráo ciphertext giữa hồ sơ', async () => {
    const { main, familyId } = await setup();
    const create = async () =>
      (await (
        await t.call(main, 'POST', base, {
          displayName: 'Mẹ',
          birthYear: 1950,
          consent,
          heightCm: 165.5,
          weightKg: 58.4,
        })
      ).json()) as HealthProfile;
    const a = await create();
    const b = await create();
    const stored = await row(a.id);
    expect(stored.height_cm).toMatch(/^enc1\.\d+\./);
    expect(stored.weight_kg).toMatch(/^enc1\.\d+\./);
    const crypto = await loadTestFamilyCrypto(t.owner, familyId, t.masterKeys);
    expect(
      openNullableNumeric(crypto, familyId, a.id, 'health_profiles', a.id, 'height_cm', stored.height_cm),
    ).toBe(165.5);
    for (const column of ['height_cm', 'weight_kg']) {
      expect(() =>
        openNullableNumeric(crypto, familyId, b.id, 'health_profiles', b.id, column, stored[column]),
      ).toThrow();
    }
    await t.owner.query('UPDATE health_profiles SET height_cm=$2 WHERE id=$1', [b.id, stored.height_cm]);
    expect((await t.call(main, 'GET', base)).status).toBe(500);
  });
});
