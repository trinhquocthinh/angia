import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { HealthProfile } from '@angia/contracts';
import { confirmConsentByAttestation } from '@src/shared/test/confirmConsentByAttestation.js';
import { vietnamDate } from '@src/shared/test/createFiniteCourse.js';
import { expectCrossFamilyDenied } from '@src/shared/test/expectCrossFamilyDenied.js';
import { seedPendingDocument } from '@src/shared/test/seedPendingDocument.js';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';

const ENC1_RE = /^enc1\.1\.[A-Za-z0-9_-]{38,}$/;
const HMAC1_RE = /^hmac1\.[0-9a-f]{64}$/;

describe('Mã hóa đơn thuốc, đợt thuốc, nhắc liều và tuân thủ (SPEC-086, TC-947/957/958)', () => {
  let t: ProfileTestApp;
  beforeAll(async () => {
    t = await startProfileTestApp();
  });
  afterAll(async () => t?.stop());

  it('TC-947 & TC-957 & TC-958: cột lâm sàng lưu enc1.*/hmac1.*, không lộ hmac1, chặn tráo AAD và cô lập gia đình', async () => {
    const famA = await t.family();
    const mainA = await t.session(famA, 'main', 'Cô Lan');
    const famB = await t.family();
    const mainB = await t.session(famB);

    const createProfile = async (name: string) => {
      const p = (await (
        await t.call(mainA, 'POST', '/api/health-profiles', { displayName: name, birthYear: 1960 })
      ).json()) as HealthProfile;
      await confirmConsentByAttestation(t, mainA, p.id);
      return p;
    };
    const p1 = await createProfile('Bà Lan');
    const p2 = await createProfile('Ông Bình');

    const today = vietnamDate(0);
    const yesterday = vietnamDate(-1);
    const saveManual = (profileId: string, body: object) =>
      t.call(mainA, 'POST', `/api/health-profiles/${profileId}/manual-records`, {
        type: 'prescription',
        data: body,
      });

    const r1 = await saveManual(p1.id, {
      type: 'prescription',
      issuedDate: yesterday,
      revisitDate: vietnamDate(7),
      facility: 'BV Bạch Mai',
      diagnosis: 'Tăng huyết áp độ 2',
      items: [
        {
          name: 'Amlodipin ５mg',
          strength: '5mg',
          quantityPerDose: 1,
          externalUse: false,
          doseUnit: 'viên',
          slots: ['morning'],
          durationDays: 10,
          longTerm: false,
          note: 'Uống sau ăn',
          totalQuantity: 10,
        },
        {
          name: 'Paracetamol',
          strength: '500mg',
          quantityPerDose: null,
          externalUse: false,
          doseUnit: 'viên',
          slots: ['as_needed'],
          durationDays: 5,
          longTerm: false,
          note: null,
          totalQuantity: null,
          minIntervalText: 'cách 6 giờ',
        },
      ],
    });
    expect(r1.status).toBe(200);
    const rx1 = ((await r1.json()) as { prescription: { id: string } }).prescription;

    const r2 = await saveManual(p2.id, {
      type: 'prescription',
      issuedDate: yesterday,
      revisitDate: null,
      facility: 'BV E',
      diagnosis: 'Rối loạn lipid máu',
      items: [
        {
          name: 'Atorvastatin',
          strength: '20mg',
          quantityPerDose: 1,
          externalUse: false,
          doseUnit: 'viên',
          slots: ['evening'],
          durationDays: 10,
          longTerm: false,
          note: null,
          totalQuantity: 10,
        },
      ],
    });
    expect(r2.status).toBe(200);
    const rx2 = ((await r2.json()) as { prescription: { id: string } }).prescription;

    // TC-957: xung đột thuốc không trả hmac1.* ra JSON.
    const conflict = await t.call(mainA, 'POST', `/api/health-profiles/${p1.id}/medication-courses`, {
      name: ' \u200Bamlodipin   5MG '.normalize('NFD'),
      strength: '5mg',
      quantityPerDose: 1,
      doseUnit: 'viên',
      slots: ['morning'],
      startDate: today,
    });
    expect(conflict.status).toBe(409);
    const conflictText = await conflict.text();
    expect(conflictText).not.toContain('hmac1.');
    expect(conflictText).toContain('amlodipin 5mg');

    // Khi cần + userIntervalText
    const curRes = await t.call(mainA, 'GET', `/api/health-profiles/${p1.id}/medication-courses/current`);
    expect(curRes.status).toBe(200);
    const curCourses = ((await curRes.json()) as { courses: { id: string; name: string }[] }).courses;
    const prnId = curCourses.find((c) => c.name === 'Paracetamol')!.id;
    expect(
      (
        await t.call(mainA, 'PUT', `/api/health-profiles/${p1.id}/medication-courses/${prnId}/interval`, {
          text: 'tối đa 3 lần/ngày',
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await t.call(mainA, 'POST', `/api/health-profiles/${p1.id}/as-needed-doses`, {
          courseId: prnId,
          givenAt: new Date(Date.now() - 60_000).toISOString(),
          quantity: 1,
          unit: 'viên',
        })
      ).status,
    ).toBe(201);

    // Adherence: NFKC vs NFD+ZWSP -> cùng hmac1.*
    const adh1 = await t.call(mainA, 'POST', `/api/health-profiles/${p1.id}/adherence-periods`, {
      medicationName: 'Đường Huyết ５mg',
      status: 'taking',
      fromDate: '2026-10-01',
    });
    expect(adh1.status).toBe(201);
    const adh2 = await t.call(mainA, 'POST', `/api/health-profiles/${p1.id}/adherence-periods`, {
      medicationName: ` \u200B${'Đường Huyết 5mg'.normalize('NFD')} `,
      status: 'stopped',
      fromDate: '2026-10-10',
    });
    expect(adh2.status).toBe(201);

    // Kiểm tra ciphertext & HMAC directly trong PostgreSQL bằng owner.
    const rxRows = (
      await t.owner.query('SELECT id, facility, diagnosis FROM prescriptions WHERE id=ANY($1)', [
        [rx1.id, rx2.id],
      ])
    ).rows;
    const dbRx1 = rxRows.find((r) => r.id === rx1.id)!;
    const dbRx2 = rxRows.find((r) => r.id === rx2.id)!;
    expect(dbRx1.facility).toMatch(ENC1_RE);
    expect(dbRx1.diagnosis).toMatch(ENC1_RE);

    const dbItems = (
      await t.owner.query(
        'SELECT name, name_normalized, strength, quantity_per_dose, dose_unit, note, total_quantity, min_interval_text FROM prescription_items WHERE prescription_id=$1 ORDER BY position',
        [rx1.id],
      )
    ).rows;
    expect(dbItems[0].name).toMatch(ENC1_RE);
    expect(dbItems[0].name_normalized).toMatch(HMAC1_RE);
    expect(dbItems[0].quantity_per_dose).toMatch(ENC1_RE);
    expect(dbItems[1].min_interval_text).toMatch(ENC1_RE);

    const dbAdh = (
      await t.owner.query(
        'SELECT medication_name, medication_name_normalized FROM adherence_periods WHERE health_profile_id=$1 ORDER BY from_date',
        [p1.id],
      )
    ).rows;
    expect(dbAdh).toHaveLength(2);
    expect(dbAdh[0].medication_name).toMatch(ENC1_RE);
    expect(dbAdh[0].medication_name_normalized).toMatch(HMAC1_RE);
    expect(dbAdh[0].medication_name_normalized).toBe(dbAdh[1].medication_name_normalized);

    // Kiểm tra đọc giải mã qua API + RLS đa gia đình.
    expect((await t.call(mainA, 'GET', `/api/health-profiles/${p1.id}/prescriptions`)).status).toBe(200);
    expect((await t.call(mainA, 'GET', `/api/health-profiles/${p1.id}/timeline`)).status).toBe(200);
    expect(
      (
        await t.call(
          mainA,
          'GET',
          `/api/health-profiles/${p1.id}/visit-summary?from=${yesterday}&to=${today}`,
        )
      ).status,
    ).toBe(200);
    await expectCrossFamilyDenied(
      () => t.call(mainB, 'GET', `/api/health-profiles/${p1.id}/prescriptions`),
      () => t.call(mainB, 'GET', `/api/health-profiles/${randomUUID()}/prescriptions`),
    );

    // TC-958: tráo ciphertext diagnosis từ rx1 (P1) sang rx2 (P2) phải lỗi AEAD (500).
    await t.owner.query('UPDATE prescriptions SET diagnosis=$1 WHERE id=$2', [dbRx1.diagnosis, rx2.id]);
    try {
      const tampered = await t.call(mainA, 'GET', `/api/health-profiles/${p2.id}/prescriptions`);
      expect(tampered.status).toBe(500);
      expect(await tampered.text()).not.toContain('Tăng huyết áp');
    } finally {
      await t.owner.query('UPDATE prescriptions SET diagnosis=$1 WHERE id=$2', [dbRx2.diagnosis, rx2.id]);
    }
    await seedPendingDocument(
      t,
      { familyId: famA, profileId: p1.id, accountId: mainA.accountId },
      {
        type: 'prescription',
        issuedDate: yesterday,
        facility: null,
        diagnosis: null,
        items: [],
      },
    );
  });
});
