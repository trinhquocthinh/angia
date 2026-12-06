import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HealthProfile } from '../application/ports';
import { useEditProfileForm } from './useEditProfileForm';

function mount(profile: Partial<HealthProfile>, success = true) {
  const save = vi.fn(async () => success);
  const close = vi.fn();
  let form: ReturnType<typeof useEditProfileForm>;
  function Probe() {
    form = useEditProfileForm(profile as HealthProfile, save, close);
    return null;
  }
  renderToStaticMarkup(<Probe />);
  return { form: form!, save, close };
}

afterEach(() => vi.useRealTimers());

describe('TC-449 & BR-090 — gửi form sửa hồ sơ gồm chiều cao và cân nặng', () => {
  it.each([null, 1899, 2027])('không gọi lưu hoặc đóng khi năm sinh là %s', async (year) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-29T00:00:00Z'));
    const { form, save, close } = mount({ birthYear: year, vitalsEnabled: false });
    form.onSubmit();
    expect(save).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });

  it.each([true, false])('gửi false để trở về theo tuổi; chỉ đóng khi lưu thành công %s', async (success) => {
    const { form, save, close } = mount({ birthYear: 2020, vitalsEnabled: false }, success);
    form.onSubmit();
    await vi.waitFor(() => expect(save).toHaveBeenCalledWith({ birthYear: 2020, vitalsEnabled: false }));
    expect(close).toHaveBeenCalledTimes(success ? 1 : 0);
  });

  it('hồ sơ đã đồng thuận gửi chiều cao, cân nặng hiện tại và null khi xóa', async () => {
    const filled = mount({
      birthYear: 1982,
      vitalsEnabled: false,
      consentStatus: 'confirmed',
      heightCm: 170,
      weightKg: 66,
    });
    expect(filled.form.canEditBodyMetrics).toBe(true);
    expect(filled.form.heightCm).toBe('170');
    expect(filled.form.weightKg).toBe('66');
    filled.form.onSubmit();
    await vi.waitFor(() =>
      expect(filled.save).toHaveBeenCalledWith({
        birthYear: 1982,
        vitalsEnabled: false,
        heightCm: 170,
        weightKg: 66,
      }),
    );

    const cleared = mount({
      birthYear: 1982,
      vitalsEnabled: false,
      consentStatus: 'confirmed',
      heightCm: null,
      weightKg: null,
    });
    cleared.form.onSubmit();
    await vi.waitFor(() =>
      expect(cleared.save).toHaveBeenCalledWith({
        birthYear: 1982,
        vitalsEnabled: false,
        heightCm: null,
        weightKg: null,
      }),
    );
  });

  it('hồ sơ chưa đồng thuận không gửi heightCm/weightKg để tránh ERR_CONSENT_REQUIRED', async () => {
    const pending = mount({
      birthYear: 1982,
      vitalsEnabled: false,
      consentStatus: 'pending',
      heightCm: null,
      weightKg: null,
    });
    expect(pending.form.canEditBodyMetrics).toBe(false);
    pending.form.onSubmit();
    await vi.waitFor(() =>
      expect(pending.save).toHaveBeenCalledWith({ birthYear: 1982, vitalsEnabled: false }),
    );
  });
});
