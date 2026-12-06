import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ProfileIdentityFields } from './ProfileIdentityFields';
import { NewProfileForm } from './NewProfileForm';

const baseProps = {
  familyName: 'Gia đình mẫu A',
  currentAccountId: 'a',
  accounts: [
    { id: 'a', displayName: 'An' },
    { id: 'b', displayName: 'Bình' },
  ],
  accountsLoading: false,
  accountsError: false,
  retry: () => undefined,
  pending: false,
  onClose: () => undefined,
  onSave: async () => undefined,
};

describe('Form tạo hồ sơ 2 bước và lựa chọn đồng thuận rõ ràng', () => {
  it('hiển thị tài khoản có thể liên kết, thanh tiến trình 2 bước và nút bỏ qua bước chỉ số', () => {
    const html = renderToStaticMarkup(<NewProfileForm {...baseProps} />);
    expect(html).toContain('Không liên kết tài khoản');
    expect(html).toContain('An');
    expect(html).toContain('Tôi đã hỏi và được đồng ý');
    expect(html).not.toContain('checked=""');
    expect(html).toContain('Đây là hồ sơ của tôi');
    expect(html).toContain('Thông tin');
    expect(html).toContain('Chỉ số');
    expect(html).toContain('Tiếp tục: Thêm chỉ số');
    expect(html).toContain('Bỏ qua bước chỉ số, tạo hồ sơ ngay');
    expect(html).not.toMatch(/\bBMI\b|bình thường|bất thường/i);
  });

  it('TC-449 — tên thân mật và năm sinh cùng hàng (sm), năm sinh bắt buộc và có nhãn tuổi', () => {
    const html = renderToStaticMarkup(
      <ProfileIdentityFields
        displayName="Bà Hòa"
        birthYear="1959"
        age={67}
        showMetricsStep
        errors={{}}
        onDisplayNameChange={() => undefined}
        onBirthYearChange={() => undefined}
      />,
    );
    const yearInput = html.match(/<input[^>]*name="birthYear"[^>]*>/)?.[0];
    expect(yearInput).toContain('required=""');
    expect(html).toContain('67 tuổi');
    expect(html).toContain('sm:grid-cols-[1.65fr_1fr]');
  });

  it('bước 2 dưới 60 tuổi chỉ hiện chiều cao, cân nặng; không có huyết áp, đường huyết hay BMI', () => {
    const html = renderToStaticMarkup(
      <NewProfileForm
        {...baseProps}
        initial={{
          step: 2,
          displayName: 'Trần Thị Bình',
          birthYear: '1984',
          consent: { checked: true, basis: 'self', respondentName: 'Trần Thị Bình' },
        }}
      />,
    );
    expect(html).toContain('Thêm chỉ số ban đầu');
    expect(html).toContain('Chỉ số cơ thể');
    expect(html).toContain('Chiều cao');
    expect(html).toContain('Cân nặng');
    expect(html).not.toContain('Lần đo đầu tiên');
    expect(html).not.toContain('Huyết áp (mmHg)');
    expect(html).not.toMatch(/\bBMI\b|bình thường|bất thường/i);
  });

  it('bước 2 từ 60 tuổi hiện thêm khối Lần đo đầu tiên với đúng icon mockup, không có BMI/đánh giá', () => {
    const html = renderToStaticMarkup(
      <NewProfileForm
        {...baseProps}
        initial={{
          step: 2,
          displayName: 'Bà Trần Thị Hòa',
          birthYear: '1959',
          consent: { checked: true, basis: 'self', respondentName: 'Bà Trần Thị Hòa' },
        }}
      />,
    );
    expect(html).toContain('Lần đo đầu tiên');
    expect(html).toContain('Từ 60 tuổi');
    expect(html).toContain('/images/profile-sections/health-3d.png');
    expect(html).toContain('/images/profile-sections/metric-glucose.svg');
    expect(html).toContain('mmol/L');
    expect(html).toContain('mg/dL');
    expect(html).not.toMatch(/\bBMI\b|bình thường|bất thường/i);
  });

  it('liên kết tài khoản người khác ẩn thanh tiến trình và bước chỉ số', () => {
    const html = renderToStaticMarkup(
      <NewProfileForm
        {...baseProps}
        initial={{ displayName: 'Ông Cả', birthYear: '1956', linkedAccountId: 'b' }}
      />,
    );
    expect(html).not.toContain('Tiếp tục: Thêm chỉ số');
    expect(html).not.toContain('Bỏ qua bước chỉ số');
    expect(html).not.toContain('Chỉ số (tùy chọn)');
    expect(html).toContain('Tạo hồ sơ');
  });

  it('khóa form và hiển thị đang lưu trong lúc gửi', () => {
    const html = renderToStaticMarkup(<NewProfileForm {...baseProps} pending />);
    expect(html).toContain('<fieldset disabled=""');
    expect(html).toContain('Đang lưu…');
  });
});
