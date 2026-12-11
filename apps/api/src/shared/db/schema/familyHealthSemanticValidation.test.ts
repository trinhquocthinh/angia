import { describe, expect, it, vi } from 'vitest';
import { recordAsNeededDose } from '@src/features/asNeededDoses/application/recordAsNeededDose.js';
import { setCourseInterval } from '@src/features/asNeededDoses/application/setCourseInterval.js';
import { savePrescription } from '@src/features/documents/application/savePrescription.js';
import { confirmDose } from '@src/features/doseConfirmations/application/confirmDose.js';
import type { DoseConfirmationRepository } from '@src/features/doseConfirmations/application/ports.js';
import { checkMeasurement } from '@src/features/measurements/domain/checkMeasurement.js';
import { createSelfReportedCourse } from '@src/features/medications/application/createSelfReportedCourse.js';
import { prepareExerciseNote } from '@src/features/painJournal/domain/exerciseNote.js';
import { preparePainEntry } from '@src/features/painJournal/domain/painEntry.js';
import { decideLinkConsent } from '@src/features/profileLinks/domain/decideLinkConsent.js';
import { createConsentReceipt } from '@src/features/profiles/domain/createConsentReceipt.js';
import { checkTemperature } from '@src/features/temperatures/domain/checkTemperature.js';
import { recordTemperature } from '@src/features/temperatures/application/recordTemperature.js';
import {
  clock,
  makeAsNeededRepo,
  makeMedicationRepo,
  makeReviewStore,
  makeTemperatureRepo,
  NOW,
} from '@src/shared/test/semanticValidationStubs.js';

describe('TC-948: chuyển kiểm tra ngữ nghĩa lên Domain/Application trước khi mã hóa', () => {
  it('từ chối chỉ số huyết áp, nhịp tim và đường huyết vi phạm cấu trúc', () => {
    const bp = {
      kind: 'blood_pressure' as const,
      systolic: 110,
      diastolic: 120,
      pulse: 72,
      glucoseValue: null,
      glucoseUnit: null,
    };
    expect(checkMeasurement(bp, true)).toEqual({ ok: false, code: 'ERR_BP_INVALID' });
    expect(checkMeasurement({ ...bp, systolic: 120, diastolic: 80, pulse: 0 }, true)).toEqual({
      ok: false,
      code: 'ERR_VALIDATION',
    });
    const gl = {
      kind: 'glucose' as const,
      systolic: null,
      diastolic: null,
      pulse: null,
      glucoseValue: 6.5,
      glucoseUnit: null,
    };
    expect(checkMeasurement({ ...gl, glucoseValue: 0, glucoseUnit: 'mmol/L' }, true)).toEqual({
      ok: false,
      code: 'ERR_VALIDATION',
    });
    expect(checkMeasurement(gl, true)).toEqual({ ok: false, code: 'ERR_GLUCOSE_UNIT_REQUIRED' });
  });

  it('từ chối nhiệt độ ngoài miền an toàn 25.0–50.0 kể cả khi confirmOutOfRange = true', async () => {
    for (const celsius of [55, 24.9, Number.NaN]) {
      expect(checkTemperature(celsius, true)).toEqual({ ok: false, code: 'ERR_VALIDATION' });
      const res = await recordTemperature(
        makeTemperatureRepo(),
        { familyId: 'f', profileId: 'p', accountId: 'a', celsius, measuredAt: NOW, confirmOutOfRange: true },
        clock,
      );
      expect(res).toEqual({ ok: false, code: 'ERR_VALIDATION' });
    }
  });

  it('từ chối lần ghi đau và ghi chú bài tập vượt độ dài hoặc sai miền', () => {
    const issue = { status: 'tracking' as const, resolvedOn: null };
    for (const bad of [{ level: 0 }, { level: 11 }, { level: 5, note: 'a'.repeat(501) }]) {
      expect(preparePainEntry(issue, { kind: 'create', value: bad }, NOW)).toEqual({
        ok: false,
        code: 'ERR_VALIDATION',
      });
    }
    const baseEx = {
      name: 'Đi bộ',
      source: 'prescribed' as const,
      prescriber: 'BS. An',
      startDate: '2026-12-01',
      endDate: null,
      note: null,
    };
    for (const bad of [
      { ...baseEx, name: '   ' },
      { ...baseEx, name: 'a'.repeat(101) },
      { ...baseEx, prescriber: 'a'.repeat(101) },
      { ...baseEx, note: 'a'.repeat(1001) },
    ]) {
      expect(prepareExerciseNote(bad, 'create')).toEqual({ ok: false, code: 'ERR_VALIDATION' });
    }
  });

  it('kiểm tên đồng thuận và người xác nhận liều thuốc <= 60 ký tự không trống', async () => {
    expect(
      createConsentReceipt(
        { kind: 'attestation', attestation: true, basis: 'guardian', respondentName: 'a'.repeat(61) },
        null,
        { id: 'acc-1', displayName: 'Main' },
        NOW,
      ),
    ).toEqual({ ok: false, code: 'ERR_VALIDATION' });

    const linkedPatch = decideLinkConsent(
      { id: 'p1', displayName: 'Mẹ', consentStatus: 'pending', consentWithdrawnAt: null },
      'accepted',
      { id: 'acc-2', displayName: `  ${'e\u0301'.repeat(65)}  `, familyId: 'f1', healthProfileId: null },
      NOW,
    );
    expect(linkedPatch).toMatchObject({ consentRespondentName: 'é'.repeat(60) });

    const doseRepo: DoseConfirmationRepository = {
      withFamily: (_f, work) =>
        work({
          lockReminder: async () => ({
            id: 'r1',
            profileId: 'p1',
            date: '2026-12-02',
            slot: 'morning',
            consentStatus: 'confirmed',
            audience: { linked: false, recipientIds: ['a1'] },
            confirmation: null,
          }),
          insert: vi.fn(),
          remove: vi.fn(),
        }),
      withProfileDay: vi.fn(),
    };
    expect(
      await confirmDose(
        doseRepo,
        { familyId: 'f', accountId: 'a1', isMain: true, displayName: '   ' },
        'r1',
        clock,
      ),
    ).toEqual({ ok: false, code: 'ERR_VALIDATION' });
  });

  it('từ chối liều khi cần, khoảng cách thuốc và đơn thuốc vi phạm miền/độ dài', async () => {
    const baseDose = {
      familyId: 'f',
      profileId: 'p',
      accountId: 'a',
      courseId: 'c1',
      givenAt: NOW,
      quantity: 1,
      unit: 'viên',
    };
    for (const bad of [
      { ...baseDose, quantity: 0 },
      { ...baseDose, quantity: 1001 },
      { ...baseDose, unit: '   ' },
      { ...baseDose, unit: 'a'.repeat(21) },
    ]) {
      expect(await recordAsNeededDose(makeAsNeededRepo(), bad, clock)).toEqual({
        ok: false,
        code: 'ERR_VALIDATION',
      });
    }
    for (const text of ['   ', 'a'.repeat(101)]) {
      expect(
        await setCourseInterval(makeAsNeededRepo(), { familyId: 'f', profileId: 'p', courseId: 'c1', text }),
      ).toEqual({ ok: false, code: 'ERR_VALIDATION' });
    }
    for (const missingCase of [
      { name: 'Vitamin', quantityPerDose: 0, code: 'ERR_DOSE_INFO_MISSING' },
      { name: '   ', quantityPerDose: 1, code: 'ERR_VALIDATION' },
    ]) {
      const res = await createSelfReportedCourse(makeMedicationRepo(), {
        familyId: 'f',
        profileId: 'p',
        name: missingCase.name,
        quantityPerDose: missingCase.quantityPerDose,
        doseUnit: 'viên',
        slots: ['morning'],
        startDate: '2026-12-01',
      });
      expect(res).toEqual({ ok: false, code: missingCase.code });
    }

    const baseItem = {
      name: 'Thuốc A',
      strength: null,
      quantityPerDose: 1,
      externalUse: false,
      doseUnit: 'viên',
      slots: ['as_needed' as const],
      durationDays: 5,
      longTerm: false,
      note: null,
      totalQuantity: 10,
      minIntervalText: null as string | null,
    };
    for (const badItem of [
      { ...baseItem, totalQuantity: 0 },
      { ...baseItem, durationDays: 0 },
      { ...baseItem, minIntervalText: 'a'.repeat(101) },
      { ...baseItem, slots: ['morning' as const], minIntervalText: 'Cách 4 giờ' },
    ]) {
      expect(
        await savePrescription(
          makeReviewStore(),
          { healthProfileId: 'p1', sourceDocumentId: 'd1' },
          {
            type: 'prescription',
            issuedDate: '2026-12-01',
            facility: null,
            diagnosis: null,
            items: [badItem],
          },
          true,
        ),
      ).toEqual({ ok: false, code: 'ERR_VALIDATION' });
    }
  });
});
