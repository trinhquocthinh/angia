import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PrescriptionPayload } from '../../application/reviewPorts';
import { PrescriptionForm } from './PrescriptionForm';
import { RowErrorSummary } from './RowErrorSummary';

const payload: PrescriptionPayload = {
  type: 'prescription',
  issuedDate: '2026-10-01',
  revisitDate: null,
  facility: 'BV Nhân dân Gia Định',
  diagnosis: 'Tăng huyết áp',
  items: [
    {
      name: 'Amlodipin',
      strength: '5mg',
      quantityPerDose: 1,
      doseUnit: 'viên',
      slots: ['morning'],
      durationDays: null,
      longTerm: true,
      note: null,
      totalQuantity: null,
    },
  ],
};

const props = { pending: false, error: null, onSubmit: () => undefined };

describe('Form duyệt đơn thuốc (SPEC-010, BR-025)', () => {
  // Giá trị ô nhập do RHF gán sau khi mount; ánh xạ giá trị đã kiểm ở prescriptionForm.test.ts.
  it('có ngày kê bắt buộc, nơi khám, chẩn đoán và mỗi dòng thuốc một khối', () => {
    const html = renderToStaticMarkup(<PrescriptionForm {...props} payload={payload} />);
    expect(html).toContain('Ngày kê đơn *');
    expect(html).toContain('Ngày hẹn tái khám');
    expect(html).toContain('name="revisitDate"');
    expect(html).toContain('name="facility"');
    expect(html).toContain('Chẩn đoán ghi trên đơn');
    expect(html).toContain('Danh sách thuốc');
    expect(html).toContain('1 loại');
    expect(html).toContain('>Thông tin chung<');
    expect(html).toContain('name="items.0.name"');
    expect(html).toContain('Thêm thuốc');
  });

  it('đánh dấu buổi đã chọn, giữ chip đều chiều cao và khóa ô số ngày khi dài hạn', () => {
    const html = renderToStaticMarkup(<PrescriptionForm {...props} payload={payload} />);
    expect(html).toMatch(/aria-pressed="true"[^>]*data-segment="true"[^>]*>(<[^>]+>)*Sáng/);
    expect(html).toMatch(/aria-pressed="false"[^>]*data-segment="true"[^>]*>Tối/);
    expect(html).toContain('grid-cols-2 gap-2 outline-none @sm:grid-cols-4');
    expect(html).toMatch(/id="items-0-durationDays"[^>]*readOnly=""/);
  });

  it('nhắc đối chiếu liều mỗi lần do tự động nhận diện điền (carry-over E1)', () => {
    const html = renderToStaticMarkup(<PrescriptionForm {...props} payload={payload} />);
    expect(html).toContain('Tự động nhận diện — đối chiếu số lượng với ảnh.');
  });

  it('chưa có bản trích xuất thì mở một dòng trống, không có nút xóa dòng cuối cùng', () => {
    const html = renderToStaticMarkup(<PrescriptionForm {...props} payload={null} />);
    expect(html).toContain('Chưa có dữ liệu tự động nhận diện, vui lòng nhập theo ảnh.');
    expect(html).toContain('id="rx-item-0"');
    expect(html).not.toContain('Xóa dòng 1');
    expect(html).not.toContain('Tự động nhận diện — đối chiếu');
  });

  it('BR-025: gợi ý số ngày từ tổng số lượng chỉ hiện nút Áp dụng, không tự điền ô số ngày', () => {
    const item = { ...payload.items[0]!, slots: ['morning', 'evening'] as const, longTerm: false };
    const suggested = { ...payload, items: [{ ...item, slots: [...item.slots], totalQuantity: 30 }] };
    const html = renderToStaticMarkup(<PrescriptionForm {...props} payload={suggested} />);
    expect(html).toContain('30 ÷ (1 × 2 buổi) =');
    expect(html).toContain('Áp dụng 15 ngày');
    const noTotal = renderToStaticMarkup(<PrescriptionForm {...props} payload={payload} />);
    expect(noTotal).not.toContain('Áp dụng');
  });

  it('không có ô bác sĩ điều trị', () => {
    expect(renderToStaticMarkup(<PrescriptionForm {...props} payload={payload} />)).not.toContain('Bác sĩ');
  });

  it('thống nhất font sans-serif và cỡ chữ body trên mọi ô nhập thuốc', () => {
    const html = renderToStaticMarkup(<PrescriptionForm {...props} payload={payload} />);
    const nameInput = html.match(/<input[^>]*id="items-0-name"[^>]*>/)?.[0] ?? '';
    const strengthInput = html.match(/<input[^>]*id="items-0-strength"[^>]*>/)?.[0] ?? '';
    const doseInput = html.match(/<input[^>]*id="items-0-quantityPerDose"[^>]*>/)?.[0] ?? '';
    expect(nameInput).toContain('font-sans');
    expect(nameInput).toContain('text-body');
    expect(nameInput).not.toContain('Newsreader');
    expect(strengthInput).toContain('font-sans');
    expect(strengthInput).toContain('text-body');
    expect(doseInput).toContain('font-sans');
    expect(doseInput).toContain('text-body');
  });
});

describe('Tóm tắt dòng lỗi', () => {
  it('liên kết tới đúng dòng thuốc thiếu thông tin', () => {
    const html = renderToStaticMarkup(
      <RowErrorSummary
        noun="dòng thuốc"
        anchorPrefix="rx-item"
        rows={[{ index: 1, label: 'Dòng 2 · Metformin', messages: ['Chọn ít nhất một buổi dùng.'] }]}
      />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('href="#rx-item-1"');
    expect(html).toContain('Còn 1 dòng thuốc thiếu thông tin:');
    expect(html).toContain('Dòng 2 · Metformin');
    expect(html).toContain('Chọn ít nhất một buổi dùng.');
  });

  it('không hiện gì khi không có dòng lỗi', () => {
    expect(renderToStaticMarkup(<RowErrorSummary rows={[]} noun="chỉ số" anchorPrefix="lab-item" />)).toBe(
      '',
    );
  });
});
