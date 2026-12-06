import { describe, expect, it } from 'vitest';
import { createMemoryProfileRepository } from '@src/shared/test/createMemoryProfileRepository.js';
import { createProfile } from './createProfile.js';
import { updateProfile } from './updateProfile.js';
import { listProfiles } from './listProfiles.js';

const now = () => new Date('2026-12-31T17:05:00Z');
const consent = {
  kind: 'attestation' as const,
  attestation: true as const,
  basis: 'self' as const,
  respondentName: 'Mẹ',
};
const base = { displayName: 'Mẹ', birthYear: 1967, consent };
const bp = { bloodPressure: { systolic: 120, diastolic: 80 } };

describe('Chỉ số cơ thể và lần đo đầu tiên', () => {
  it('TC-964: lưu chỉ số cho trẻ và xóa bằng null', async () => {
    const repo = createMemoryProfileRepository();
    const created = await createProfile(
      repo,
      'f',
      { ...base, birthYear: 2020, heightCm: 100.5, weightKg: 20 },
      now,
      'main',
    );
    expect(created).toMatchObject({ ok: true, value: { heightCm: 100.5, weightKg: 20 } });
    if (!created.ok) throw new Error('Không tạo được hồ sơ');
    expect(await updateProfile(repo, 'f', created.value.id, { heightCm: null }, now, 'main')).toMatchObject({
      ok: true,
      value: { heightCm: null, weightKg: 20 },
    });
  });
  it.each([{ heightCm: 165.25 }, { weightKg: 301 }])(
    'TC-965: application từ chối chỉ số sai %j',
    async (metrics) => {
      expect(
        await createProfile(createMemoryProfileRepository(), 'f', { ...base, ...metrics }, now, 'main'),
      ).toEqual({ ok: false, code: 'ERR_VALIDATION' });
    },
  );
  it('TC-966: chặn lần đo khi chưa đủ 60 tuổi', async () => {
    expect(
      await createProfile(
        createMemoryProfileRepository(),
        'f',
        { ...base, birthYear: 1968, initialMeasurement: bp },
        now,
        'main',
      ),
    ).toEqual({ ok: false, code: 'ERR_VALIDATION' });
  });
  it.each([{ heightCm: 165 }, { weightKg: 60 }, { initialMeasurement: bp }])(
    'TC-968: chặn dữ liệu sức khỏe khi pending %j',
    async (extra) => {
      expect(
        await createProfile(
          createMemoryProfileRepository(),
          'f',
          { displayName: 'Mẹ', birthYear: 1950, ...extra },
          now,
          'main',
        ),
      ).toEqual({ ok: false, code: 'ERR_VALIDATION' });
    },
  );
  it('TC-969: không cho xóa chỉ số khi pending', async () => {
    const repo = createMemoryProfileRepository();
    const result = await createProfile(repo, 'f', { displayName: 'Mẹ', birthYear: 1950 }, now, 'main');
    if (!result.ok) throw new Error('Không tạo được hồ sơ');
    expect(await updateProfile(repo, 'f', result.value.id, { heightCm: null }, now, 'main')).toEqual({
      ok: false,
      code: 'ERR_CONSENT_REQUIRED',
    });
  });
  it('TC-967: dùng lại kiểm tra huyết áp và khoảng khả dĩ', async () => {
    for (const [systolic, code] of [
      [70, 'ERR_BP_INVALID'],
      [300, 'ERR_OUT_OF_RANGE_UNCONFIRMED'],
    ] as const) {
      expect(
        await createProfile(
          createMemoryProfileRepository(),
          'f',
          { ...base, initialMeasurement: { bloodPressure: { systolic, diastolic: 80 } } },
          now,
          'main',
        ),
      ).toMatchObject({ ok: false, code });
    }
  });
  it('TC-972: đúng mốc 60 theo năm Việt Nam, số đo và thời điểm tạo trả qua danh sách', async () => {
    const repo = createMemoryProfileRepository();
    expect(await createProfile(repo, 'f', { ...base, initialMeasurement: bp }, now, 'main')).toMatchObject({
      ok: true,
    });
    expect((await listProfiles(repo, 'f', 'main', now))[0]).toMatchObject({
      latestBloodPressure: {
        systolic: 120,
        diastolic: 80,
        pulse: null,
        measuredOn: '2027-01-01',
        measuredTime: '00:05',
      },
      latestBloodGlucose: null,
    });
  });
});
