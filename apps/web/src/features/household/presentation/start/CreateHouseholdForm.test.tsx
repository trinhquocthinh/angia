import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { CreateHouseholdForm } from './CreateHouseholdForm';
vi.mock('@tanstack/react-router', () => ({ Link: () => null }));
it('tạo nhà có năm sinh bắt buộc và câu đồng thuận ngay trước nút, không có ô tích', () => {
  const html = renderToStaticMarkup(<CreateHouseholdForm token="csrf" refresh={async () => undefined} />);
  expect(html).toContain('Năm sinh của bạn');
  expect(html).toContain('inputMode="numeric"');
  expect(html).toContain('autoComplete="bday-year"');
  expect(html).toMatch(/id="household-birth-year"[^>]*required/);
  expect(html).toContain(
    'Khi bấm Tạo nhà, ANGEN tạo hồ sơ sức khỏe của bạn và bạn đồng ý lưu dữ liệu sức khỏe của chính mình trong nhà này.',
  );
  expect(html).toMatch(/class="household-create-consent"[^]*<\/p><button/);
  expect(html).not.toContain('type="checkbox"');
  expect(html).toContain('Tạo sẵn cùng nhà');
});
