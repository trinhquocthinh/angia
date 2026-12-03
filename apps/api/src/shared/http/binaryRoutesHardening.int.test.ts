import { createSecretKey, randomUUID } from 'node:crypto';
import {
  ANGIAE01_CONTENT_TYPE,
  ANGIAE01_EXPORT_DEK_VERSION,
  buildAngiae01ExportAadPrefix,
  encryptBytesToAngiae01,
  generateExportDek,
  wrapExportDek,
} from '@angia/crypto';
import type { HealthProfile } from '@angia/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { confirmConsentByAttestation } from '@src/shared/test/confirmConsentByAttestation.js';
import { expectCrossFamilyDenied } from '@src/shared/test/expectCrossFamilyDenied.js';
import type { SeededSession } from '@src/shared/test/seedAuthFixtures.js';
import { seedPendingDocument } from '@src/shared/test/seedPendingDocument.js';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';

function expectBinaryHeaders(res: Response) {
  expect(res.headers.get('cache-control')).toBe('no-store');
  expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  expect(res.headers.get('content-security-policy')).toBe("default-src 'none'; sandbox");
  expect(res.headers.get('cross-origin-resource-policy')).toBe('same-origin');
}

async function seedReadyExport(t: ProfileTestApp, accountId: string) {
  const id = randomUUID();
  const objectKey = `exports/${id}.zip`;
  const dek = generateExportDek();
  const wrapped = wrapExportDek(t.masterKeys, { exportId: id, dek });
  const plain = new Uint8Array([80, 75, 3, 4, 1, 2, 3, 4]);
  await t.owner.query(
    `INSERT INTO data_exports(id,account_id,status,object_key,expires_at,kek_id,wrapped_key)
     VALUES($1,$2,'ready',$3,now()+interval '24 hours',$4,$5)`,
    [id, accountId, objectKey, wrapped.kekId, wrapped.wrappedKey],
  );
  const encrypted = encryptBytesToAngiae01(
    {
      dekVersion: ANGIAE01_EXPORT_DEK_VERSION,
      key: createSecretKey(dek),
      aadPrefixBytes: buildAngiae01ExportAadPrefix(id, objectKey),
    },
    plain,
  );
  t.objects.set(objectKey, { body: encrypted, contentType: ANGIAE01_CONTENT_TYPE });
  return { id, plain };
}

describe('TC-962: Header bảo mật /api/* và giới hạn ảnh/ZIP trên PostgreSQL (SPEC-088, BR-089)', () => {
  let t: ProfileTestApp;
  const clock = { now: 2_000_000 };

  beforeAll(async () => {
    t = await startProfileTestApp(undefined, {
      heavyRateLimit: {
        perMinute: 1000,
        imagePerMinute: 3,
        imageMaxConcurrent: 2,
        exportPerMinute: 3,
        exportMaxConcurrent: 2,
        now: () => clock.now,
      },
    });
  });

  afterAll(async () => t?.stop());

  async function seedImageAndExport() {
    const familyId = await t.family();
    const main = await t.session(familyId);
    const otherUser = await t.session(familyId, 'member');
    const created = await t.call(main, 'POST', '/api/health-profiles', {
      birthYear: 1960,
      displayName: 'Bố',
    });
    const profile = (await created.json()) as HealthProfile;
    await confirmConsentByAttestation(t, main, profile.id);
    const doc = await seedPendingDocument(
      t,
      { familyId, profileId: profile.id, accountId: main.accountId },
      { type: 'device_reading' },
    );
    const exp = await seedReadyExport(t, main.accountId);
    const expOther = await seedReadyExport(t, otherUser.accountId);
    return { main, otherUser, documentId: doc.documentId, exportId: exp.id, expOtherId: expOther.id };
  }

  it('TC-962: /api/* mặc định có no-store & nosniff trừ /api/legal/current; binary route có CSP sandbox + CORP', async () => {
    const f = await seedImageAndExport();

    for (const [resPromise, expectedStatus] of [
      [t.app.request('/api/health'), 200],
      [t.app.request('/api/me'), 401],
      [t.call(f.main, 'GET', '/api/me'), 200],
      [t.call(f.main, 'GET', '/api/health-profiles'), 200],
    ] as const) {
      const res = await resPromise;
      expect(res.status).toBe(expectedStatus);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    }

    const legal = await t.app.request('/api/legal/current');
    expect(legal.status).toBe(200);
    expect(legal.headers.get('cache-control')).toBeNull();

    const imageRes = await t.call(f.main, 'GET', `/api/source-documents/${f.documentId}/image`);
    expect(imageRes.status).toBe(200);
    expectBinaryHeaders(imageRes);
    await imageRes.arrayBuffer();

    const exportRes = await t.call(f.main, 'GET', `/api/me/data-exports/${f.exportId}/file`);
    expect(exportRes.status).toBe(200);
    expectBinaryHeaders(exportRes);
    await exportRes.arrayBuffer();

    const unauthImg = await t.app.request(`/api/source-documents/${f.documentId}/image`);
    expect(unauthImg.status).toBe(401);
    expectBinaryHeaders(unauthImg);

    const other = await t.session(await t.family());
    await expectCrossFamilyDenied(
      () => t.call(other, 'GET', `/api/source-documents/${f.documentId}/image`),
      () => t.call(other, 'GET', `/api/source-documents/${randomUUID()}/image`),
    );
    await expectCrossFamilyDenied(
      () => t.call(other, 'GET', `/api/me/data-exports/${f.exportId}/file`),
      () => t.call(other, 'GET', `/api/me/data-exports/${randomUUID()}/file`),
    );
  });

  async function expectBurstLimits(
    actor: SeededSession,
    secondActor: SeededSession,
    pathFor: (user: SeededSession) => string,
  ) {
    clock.now += 120_000;
    const open1 = await t.call(actor, 'GET', pathFor(actor));
    const open2 = await t.call(actor, 'GET', pathFor(actor));
    expect(open1.status).toBe(200);
    expect(open2.status).toBe(200);

    const busy = await t.call(actor, 'GET', pathFor(actor));
    expect(busy.status).toBe(503);
    expectBinaryHeaders(busy);
    expect(Number(busy.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
    expect(await busy.json()).toMatchObject({ error: { code: 'ERR_UPLOAD_BUSY' } });

    await open1.arrayBuffer();
    await open2.arrayBuffer();

    const thirdOk = await t.call(actor, 'GET', pathFor(actor));
    expect(thirdOk.status).toBe(200);
    await thirdOk.arrayBuffer();

    const limited = await t.call(actor, 'GET', pathFor(actor));
    expect(limited.status).toBe(429);
    expectBinaryHeaders(limited);
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
    expect(await limited.json()).toMatchObject({ error: { code: 'ERR_RATE_LIMITED' } });

    const isolated = await t.call(secondActor, 'GET', pathFor(secondActor));
    expect(isolated.status).toBe(200);
    await isolated.arrayBuffer();

    clock.now += 60_001;
    const recovered = await t.call(actor, 'GET', pathFor(actor));
    expect(recovered.status).toBe(200);
    await recovered.arrayBuffer();
  }

  it('TC-962: giới hạn đồng thời (503) & tần suất (429) cho tải ảnh chứng từ và ZIP gói xuất', async () => {
    const f = await seedImageAndExport();
    const otherFamilyId = await t.family();
    const otherMain = await t.session(otherFamilyId);
    const otherProfile = (await (
      await t.call(otherMain, 'POST', '/api/health-profiles', { birthYear: 1970, displayName: 'Cô' })
    ).json()) as HealthProfile;
    await confirmConsentByAttestation(t, otherMain, otherProfile.id);
    const otherDoc = await seedPendingDocument(
      t,
      { familyId: otherFamilyId, profileId: otherProfile.id, accountId: otherMain.accountId },
      { type: 'device_reading' },
    );

    await expectBurstLimits(f.main, otherMain, (u) =>
      u.accountId === f.main.accountId
        ? `/api/source-documents/${f.documentId}/image`
        : `/api/source-documents/${otherDoc.documentId}/image`,
    );

    await expectBurstLimits(f.main, f.otherUser, (u) =>
      u.accountId === f.main.accountId
        ? `/api/me/data-exports/${f.exportId}/file`
        : `/api/me/data-exports/${f.expOtherId}/file`,
    );
  });
});
