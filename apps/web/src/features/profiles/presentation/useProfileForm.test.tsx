import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProfileRequest } from '../application/ports';
import { ProfileRequestError } from '../application/ProfileRequestError';
import type { ConsentDraft } from '../application/readConsentDraft';
import { mapProfileSubmitError } from './mapProfileSubmitError';
import { useProfileForm, type ProfileFormInitial } from './useProfileForm';

const consent: ConsentDraft = { checked: true, basis: 'guardian', respondentName: '  Mẹ  ' };

function mount(onSave: (body: ProfileRequest) => Promise<unknown>, initial?: ProfileFormInitial) {
  let hook!: ReturnType<typeof useProfileForm>;
  function Probe() {
    hook = useProfileForm(false, onSave, 'main', initial);
    return null;
  }
  renderToStaticMarkup(<Probe />);
  return hook;
}

afterEach(() => vi.useRealTimers());

describe('TC-558 & BR-090/091 — nối form tạo hồ sơ 2 bước tới payload consent và chỉ số', () => {
  it.each([
    [
      '',
      consent,
      {
        displayName: 'Bé An',
        birthYear: 2020,
        consent: { kind: 'attestation', attestation: true, basis: 'guardian', respondentName: 'Mẹ' },
      },
    ],
    ['', { ...consent, checked: false }, { displayName: 'Bé An', birthYear: 2020 }],
    [
      'main',
      consent,
      { displayName: 'Bé An', birthYear: 2020, linkedAccountId: 'main', consent: { kind: 'self' } },
    ],
    [
      'main',
      { ...consent, checked: false },
      { displayName: 'Bé An', birthYear: 2020, linkedAccountId: 'main' },
    ],
    ['other', consent, { displayName: 'Bé An', birthYear: 2020, linkedAccountId: 'other' }],
  ] as const)(
    'liên kết %s và trạng thái tick gửi đúng DTO khi tạo ngay ở bước 1',
    async (linked, draft, expected) => {
      const save = vi.fn(async () => undefined);
      const hook = mount(save, {
        displayName: ' Bé An ',
        birthYear: '2020',
        linkedAccountId: linked,
        consent: draft,
      });
      await hook.save({ includeMetrics: false });
      expect(save).toHaveBeenCalledExactlyOnceWith(expected);
    },
  );

  it('bước 2 từ 60 tuổi gửi đủ chiều cao, cân nặng và lần đo đầu tiên', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T03:00:00Z'));
    const save = vi.fn(async () => undefined);
    const hook = mount(save, {
      step: 2,
      displayName: 'Bà Trần Thị Hòa',
      birthYear: '1959',
      consent: { checked: true, basis: 'self', respondentName: 'Bà Trần Thị Hòa' },
      heightCm: '153,5',
      weightKg: '51',
      systolic: '132',
      diastolic: '84',
      pulse: '74',
      glucoseValue: '5,8',
      glucoseUnit: 'mmol/L',
    });
    expect(hook.age).toBe(67);
    expect(hook.isSenior).toBe(true);
    expect(hook.showMetricsStep).toBe(true);
    await hook.save({ includeMetrics: true });
    expect(save).toHaveBeenCalledExactlyOnceWith({
      displayName: 'Bà Trần Thị Hòa',
      birthYear: 1959,
      consent: { kind: 'attestation', attestation: true, basis: 'self', respondentName: 'Bà Trần Thị Hòa' },
      heightCm: 153.5,
      weightKg: 51,
      initialMeasurement: {
        bloodPressure: { systolic: 132, diastolic: 84, pulse: 74 },
        bloodGlucose: { value: 5.8, unit: 'mmol/L' },
      },
    });
  });

  it('dưới 60 tuổi không gửi initialMeasurement dù có giá trị cũ, ô trống không gửi trường', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T03:00:00Z'));
    const save = vi.fn(async () => undefined);
    const hook = mount(save, {
      step: 2,
      displayName: 'Trần Thị Bình',
      birthYear: '1984',
      consent: { checked: true, basis: 'self', respondentName: 'Trần Thị Bình' },
      heightCm: '158',
      weightKg: '',
      systolic: '120',
      diastolic: '80',
    });
    expect(hook.isSenior).toBe(false);
    await hook.save({ includeMetrics: true });
    expect(save).toHaveBeenCalledExactlyOnceWith({
      displayName: 'Trần Thị Bình',
      birthYear: 1984,
      consent: { kind: 'attestation', attestation: true, basis: 'self', respondentName: 'Trần Thị Bình' },
      heightCm: 158,
    });
  });

  it('liên kết tài khoản người khác ẩn bước chỉ số và không gửi bất kỳ chỉ số nào', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T03:00:00Z'));
    const save = vi.fn(async () => undefined);
    const hook = mount(save, {
      displayName: 'Ông Cả',
      birthYear: '1956',
      linkedAccountId: 'other-account',
      heightCm: '164',
      weightKg: '59',
      systolic: '128',
      diastolic: '82',
    });
    expect(hook.showMetricsStep).toBe(false);
    await hook.save({ includeMetrics: true });
    expect(save).toHaveBeenCalledExactlyOnceWith({
      displayName: 'Ông Cả',
      birthYear: 1956,
      linkedAccountId: 'other-account',
    });
  });

  it('xử lý ERR_OUT_OF_RANGE_UNCONFIRMED và gửi confirmOutOfRange khi đã xác nhận', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T03:00:00Z'));
    const mapped = mapProfileSubmitError(
      new ProfileRequestError('Ngoài khoảng', 422, 'ERR_OUT_OF_RANGE_UNCONFIRMED'),
      { bloodPressure: { systolic: 300, diastolic: 80 } },
    );
    expect(mapped).toEqual({ outOfRange: ['systolic'] });

    const save = vi.fn(async () => undefined);
    const hook = mount(save, {
      step: 2,
      displayName: 'Ông Cả',
      birthYear: '1956',
      consent: { checked: true, basis: 'self', respondentName: 'Ông Cả' },
      systolic: '300',
      diastolic: '80',
      confirmOutOfRange: true,
    });
    await hook.save({ includeMetrics: true });
    expect(save).toHaveBeenCalledExactlyOnceWith({
      displayName: 'Ông Cả',
      birthYear: 1956,
      consent: { kind: 'attestation', attestation: true, basis: 'self', respondentName: 'Ông Cả' },
      initialMeasurement: {
        bloodPressure: { systolic: 300, diastolic: 80 },
        confirmOutOfRange: true,
      },
    });
  });

  it('không gửi khi tick nhưng chưa có tên/tư cách; không gửi hai lần', async () => {
    const save = vi.fn(async () => undefined);
    await mount(save, {
      displayName: 'Bé An',
      birthYear: '2020',
      consent: { ...consent, respondentName: '' },
    }).save({ includeMetrics: false });
    expect(save).not.toHaveBeenCalled();

    let finish!: () => void;
    const pending = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const hook = mount(pending, { displayName: 'Bé An', birthYear: '2020', consent });
    const first = hook.save({ includeMetrics: false });
    await hook.save({ includeMetrics: false });
    expect(pending).toHaveBeenCalledTimes(1);
    finish();
    await first;
  });
});
