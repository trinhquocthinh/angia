import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DocumentReview, HealthProfile, UploadBatchResponse } from '@angia/contracts';
import { ANGIAE01_CONTENT_TYPE, ANGIAE01_MAGIC, decryptAngiae01StreamToBuffer } from '@angia/crypto';
import { confirmConsentByAttestation } from '@src/shared/test/confirmConsentByAttestation.js';
import { expectCrossFamilyDenied } from '@src/shared/test/expectCrossFamilyDenied.js';
import { PENDING_JPEG, seedPendingDocument } from '@src/shared/test/seedPendingDocument.js';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';

const ENC1_RE = /^enc1\.1\.[A-Za-z0-9_-]{38,}$/;

const jpeg = () => {
  const bytes = new Uint8Array(2048);
  bytes.set([0xff, 0xd8, 0xff, 0xe0]);
  return bytes;
};

describe('Mã hóa hồ sơ, chứng từ và trích xuất end-to-end (SPEC-086, TC-947/958/959)', () => {
  let t: ProfileTestApp;
  beforeAll(async () => {
    t = await startProfileTestApp(undefined, { encryptObjects: true });
  });
  afterAll(async () => {
    await t?.stop();
  });

  it('TC-947 & TC-958: health_profiles lưu ciphertext enc1.*, đọc đúng qua API, tráo AAD owner_id bị từ chối', async () => {
    const familyA = await t.family();
    const mainA = await t.session(familyA);
    const familyB = await t.family();
    const mainB = await t.session(familyB);

    const p1 = (await (
      await t.call(mainA, 'POST', '/api/health-profiles', { displayName: 'Bà Ngoại', birthYear: 1955 })
    ).json()) as HealthProfile;
    const p2 = (await (
      await t.call(mainA, 'POST', '/api/health-profiles', { displayName: 'Bé Bông', birthYear: 2018 })
    ).json()) as HealthProfile;
    await confirmConsentByAttestation(t, mainA, p1.id);
    await t.call(mainA, 'PATCH', `/api/health-profiles/${p1.id}`, { birthYear: 1954 });

    const rows = (
      await t.owner.query(
        'SELECT id, display_name, birth_year, consent_respondent_name FROM health_profiles WHERE family_id=$1 ORDER BY id',
        [familyA],
      )
    ).rows;
    const r1 = rows.find((r) => r.id === p1.id)!;
    expect(r1.display_name).toMatch(ENC1_RE);
    expect(r1.birth_year).toMatch(ENC1_RE);
    expect(r1.consent_respondent_name).toMatch(ENC1_RE);

    const listed = (await (await t.call(mainA, 'GET', '/api/health-profiles')).json()) as HealthProfile[];
    expect(listed.find((p) => p.id === p1.id)).toMatchObject({
      displayName: 'Bà Ngoại',
      birthYear: 1954,
    });
    const guardians = await t.call(mainA, 'GET', `/api/health-profiles/${p2.id}/guardians`);
    expect(guardians.status).toBe(200);
    expect(((await guardians.json()) as { guardians: unknown[] }).guardians).toHaveLength(1);

    await expectCrossFamilyDenied(
      () => t.call(mainB, 'GET', `/api/health-profiles/${p1.id}/guardians`),
      () => t.call(mainB, 'GET', `/api/health-profiles/${randomUUID()}/guardians`),
    );

    // TC-958: tráo ciphertext display_name của P1 sang P2 trong cùng nhà A phải lỗi xác thực AEAD.
    const r2 = rows.find((r) => r.id === p2.id)!;
    await t.owner.query('UPDATE health_profiles SET display_name=$1 WHERE id=$2', [r1.display_name, p2.id]);
    try {
      const tampered = await t.call(mainA, 'GET', '/api/health-profiles');
      expect(tampered.status).toBe(500);
      expect(await tampered.text()).not.toContain('Bà Ngoại');
    } finally {
      await t.owner.query('UPDATE health_profiles SET display_name=$1 WHERE id=$2', [r2.display_name, p2.id]);
    }
  });

  it('TC-959 & TC-958: upload S3 mã hóa ANGIAE01, extractions.payload lưu enc1.* và chặn tráo theo source_document_id', async () => {
    const familyId = await t.family();
    const main = await t.session(familyId);
    const profile = (await (
      await t.call(main, 'POST', '/api/health-profiles', { displayName: 'Mẹ', birthYear: 1962 })
    ).json()) as HealthProfile;
    await confirmConsentByAttestation(t, main, profile.id);

    const form = new FormData();
    form.append('files', new File([jpeg()], 'don.jpg'));
    const uploaded = await t.app.request(`/api/health-profiles/${profile.id}/upload-batches`, {
      method: 'POST',
      headers: { cookie: main.cookie, 'x-csrf-token': main.csrf },
      body: form,
    });
    expect(uploaded.status).toBe(201);
    const batch = (await uploaded.json()) as UploadBatchResponse;
    const uploadKey = `families/${familyId}/profiles/${profile.id}/documents/${batch.documents[0]!.id}/upload.jpg`;
    const stored = t.objects.get(uploadKey)!;
    expect(stored.contentType).toBe(ANGIAE01_CONTENT_TYPE);
    expect(Buffer.from(stored.body.subarray(0, 8)).equals(ANGIAE01_MAGIC)).toBe(true);
    expect(
      await decryptAngiae01StreamToBuffer({
        source: Readable.from([stored.body]),
        familyId,
        objectKey: uploadKey,
        keyProvider: t.objectKeyProvider,
      }),
    ).toEqual(Buffer.from(jpeg()));

    const payload = {
      type: 'device_reading' as const,
      measuredAt: '2026-10-05',
      measuredTime: '07:10',
      kind: 'blood_pressure' as const,
      systolic: 130,
      diastolic: 80,
      pulse: 72,
      glucoseValue: null,
      glucoseUnit: null,
    };
    const doc1 = await seedPendingDocument(
      t,
      { familyId, profileId: profile.id, accountId: main.accountId },
      payload,
    );
    const doc2 = await seedPendingDocument(
      t,
      { familyId, profileId: profile.id, accountId: main.accountId },
      payload,
    );
    const extRows = (
      await t.owner.query(
        'SELECT source_document_id, payload FROM extractions WHERE source_document_id=ANY($1)',
        [[doc1.documentId, doc2.documentId]],
      )
    ).rows;
    const ext1 = extRows.find((r) => r.source_document_id === doc1.documentId)!;
    const ext2 = extRows.find((r) => r.source_document_id === doc2.documentId)!;
    expect(ext1.payload).toMatch(ENC1_RE);

    const reviewRes = await t.call(main, 'GET', `/api/source-documents/${doc1.documentId}/review`);
    expect(reviewRes.status).toBe(200);
    expect(((await reviewRes.json()) as DocumentReview).extraction).toEqual(payload);

    const imageRes = await t.call(main, 'GET', `/api/source-documents/${doc1.documentId}/image`);
    expect(imageRes.status).toBe(200);
    expect(new Uint8Array(await imageRes.arrayBuffer())).toEqual(PENDING_JPEG);

    // TC-958: tráo extractions.payload từ doc1 sang doc2 phải thất bại do owner_id = source_document_id.
    await t.owner.query('UPDATE extractions SET payload=$1 WHERE source_document_id=$2', [
      ext1.payload,
      doc2.documentId,
    ]);
    try {
      const swapped = await t.call(main, 'GET', `/api/source-documents/${doc2.documentId}/review`);
      expect(swapped.status).toBe(500);
    } finally {
      await t.owner.query('UPDATE extractions SET payload=$1 WHERE source_document_id=$2', [
        ext2.payload,
        doc2.documentId,
      ]);
    }
  });
});
