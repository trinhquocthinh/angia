import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Prescription } from '@angia/contracts';
import { PrescriptionDetailSheetView } from './PrescriptionDetailSheetView';

const sample: Prescription = {
  id: '00000000-0000-4000-8000-000000000010',
  healthProfileId: '00000000-0000-4000-8000-000000000002',
  sourceDocumentId: '00000000-0000-4000-8000-000000000099',
  issuedDate: '2026-12-10',
  revisitDate: '2026-12-13',
  facility: 'Phòng khám Nhi đồng',
  diagnosis: 'Viêm mũi họng - Viêm tiểu phế quản',
  manualWithoutSource: false,
  createdAt: '2026-12-10T01:00:00.000Z',
  items: [
    {
      id: 'item-1',
      name: 'Ambrolex',
      strength: '15mg/5ml',
      quantityPerDose: 1,
      externalUse: false,
      doseUnit: 'ml',
      slots: ['morning', 'afternoon'],
      durationDays: 3,
      longTerm: false,
      note: 'Uống sau ăn',
      totalQuantity: null,
      minIntervalText: null,
    },
  ],
};

describe('SPEC-018 / SPEC-042 — PrescriptionDetailSheetView theo vai trò', () => {
  it('main thấy ngày kê, chẩn đoán, cơ sở khám, tái khám, danh sách thuốc, Xem ảnh đơn gốc và Dùng lại đơn này', () => {
    const html = renderToStaticMarkup(
      <PrescriptionDetailSheetView
        prescription={sample}
        loading={false}
        error={null}
        readOnly={false}
        onRetry={() => undefined}
        onClose={() => undefined}
        onReuse={() => undefined}
      />,
    );
    for (const text of [
      'Đơn thuốc ngày 10/12/2026',
      'Chẩn đoán',
      'Viêm mũi họng - Viêm tiểu phế quản',
      'Cơ sở khám',
      'Phòng khám Nhi đồng',
      'Hẹn tái khám',
      '13/12/2026',
      'Danh sách thuốc trong đơn (1 thuốc)',
      'Ambrolex · 15mg/5ml',
      'Xem ảnh đơn gốc',
      'Dùng lại đơn này',
    ]) {
      expect(html).toContain(text);
    }
    expect(html).toContain(`/api/source-documents/${sample.sourceDocumentId}/image`);
  });

  it('member (readOnly) vẫn xem được chẩn đoán & danh sách thuốc nhưng ẩn hoàn toàn Xem ảnh đơn gốc và Dùng lại đơn này', () => {
    const selfView = {
      id: sample.id,
      healthProfileId: sample.healthProfileId,
      issuedDate: sample.issuedDate,
      revisitDate: sample.revisitDate,
      facility: sample.facility,
      diagnosis: sample.diagnosis,
      manualWithoutSource: sample.manualWithoutSource,
      createdAt: sample.createdAt,
      items: sample.items,
    };
    const html = renderToStaticMarkup(
      <PrescriptionDetailSheetView
        prescription={selfView}
        loading={false}
        error={null}
        readOnly
        onRetry={() => undefined}
        onClose={() => undefined}
      />,
    );
    expect(html).toContain('Đơn thuốc ngày 10/12/2026');
    expect(html).toContain('Viêm mũi họng - Viêm tiểu phế quản');
    expect(html).toContain('Ambrolex · 15mg/5ml');
    expect(html).not.toContain('Xem ảnh đơn gốc');
    expect(html).not.toContain('Dùng lại đơn này');
    expect(html).not.toContain('/api/source-documents/');
    expect(html).not.toMatch(/tốt|xấu|bất thường|khuyên dùng/i);
  });
});
