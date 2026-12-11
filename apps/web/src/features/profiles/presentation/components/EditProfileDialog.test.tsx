import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EditProfileDangerZone } from './EditProfileDangerZone';
import { EditProfileForm } from './EditProfileForm';
import { BirthYearReminder } from './BirthYearReminder';

const props = {
  birthYear: '2020',
  vitalsEnabled: false,
  heightCm: '128',
  weightKg: '26',
  canEditBodyMetrics: true,
  currentYear: 2026,
  pending: false,
  error: null,
  yearError: null,
  heightError: null,
  weightError: null,
  onBirthYearChange: () => undefined,
  onVitalsChange: () => undefined,
  onHeightChange: () => undefined,
  onWeightChange: () => undefined,
  onSubmit: () => undefined,
  onClose: () => undefined,
};

describe('TC-449 & BR-090 — form sửa hồ sơ và dải nhắc', () => {
  it.each([
    ['2020', true],
    ['2011', true],
    ['2010', false],
    ['1980', false],
    ['', false],
    ['2027', false],
  ])('năm đang nhập %s hiển thị công tắc %s', (birthYear, visible) => {
    const html = renderToStaticMarkup(<EditProfileForm {...props} birthYear={birthYear} />);
    expect(html.includes('Theo dõi huyết áp, đường huyết')).toBe(visible);
    expect(html).toContain('name="birthYear"');
    expect(html).toContain('required=""');
    expect(html).not.toContain('name="displayName"');
  });

  it('hiển thị chiều cao, cân nặng khi hồ sơ đã đồng thuận và ẩn khi chưa đồng thuận', () => {
    const confirmed = renderToStaticMarkup(<EditProfileForm {...props} canEditBodyMetrics />);
    expect(confirmed).toContain('name="heightCm"');
    expect(confirmed).toContain('name="weightKg"');
    expect(confirmed).toContain('Để trống để xóa');
    expect(confirmed).not.toMatch(/\bBMI\b|bình thường|bất thường/i);

    const pending = renderToStaticMarkup(<EditProfileForm {...props} canEditBodyMetrics={false} />);
    expect(pending).not.toContain('name="heightCm"');
    expect(pending).not.toContain('name="weightKg"');
  });

  it('khóa form lúc lưu và hiển thị lỗi năm sinh, chiều cao, cân nặng có liên kết truy cập', () => {
    const html = renderToStaticMarkup(
      <EditProfileForm
        {...props}
        pending
        yearError="Nhập năm sinh từ 1900 đến năm nay."
        heightError="Chiều cao từ 30 đến 250 cm (tối đa 1 số lẻ)."
        weightError="Cân nặng từ 1 đến 300 kg (tối đa 1 số lẻ)."
      />,
    );
    expect(html).toContain('<fieldset disabled=""');
    expect(html).toContain('Đang lưu…');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="edit-year-error"');
    expect(html).toContain('aria-describedby="edit-profile-height-error"');
    expect(html).toContain('aria-describedby="edit-profile-weight-error"');
  });

  it('dải nhắc có nút Bổ sung để mở cùng hộp thoại', () => {
    const html = renderToStaticMarkup(<BirthYearReminder onEdit={() => undefined} />);
    expect(html).toContain('Bổ sung năm sinh để AN GEN hiển thị đúng mục theo độ tuổi.');
    expect(html).toContain('type="button"');
    expect(html).toContain('Bổ sung</button>');
  });

  it('vùng quản lý hồ sơ ở đáy Sửa hồ sơ có nút Xóa hồ sơ…', () => {
    const html = renderToStaticMarkup(<EditProfileDangerZone busy={false} onDelete={() => undefined} />);
    expect(html).toContain('Quản lý hồ sơ');
    expect(html).toContain('Xóa vĩnh viễn hồ sơ và toàn bộ giấy tờ liên quan');
    expect(html).toContain('Xóa hồ sơ…</button>');
  });
});
