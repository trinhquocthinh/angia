import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { VisitSummary } from '@angia/contracts';
import { SummaryMobileReader } from './SummaryMobileReader';

const fullSummary: VisitSummary = {
  profile: { id: '0192f000-0000-7000-8000-000000000001', displayName: 'Mẹ Ngọc Lan', birthYear: 1965 },
  showsVitals: true,
  createdAt: '2026-12-11T03:00:00.000Z',
  from: '2026-09-11',
  to: '2026-12-11',
  currentMedications: [
    {
      id: 'c1',
      healthProfileId: 'p',
      prescriptionItemId: 'i1',
      source: 'prescription',
      name: 'Amlodipin',
      strength: '5 mg',
      quantityPerDose: 1,
      doseUnit: 'viên',
      slots: ['morning'],
      startDate: '2026-10-01',
      endDate: null,
      status: 'active',
      prescriptionIssuedDate: '2026-10-01',
      prescriptionId: null,
      prescriptionDiagnosis: null,
      prescriptionFacility: null,
      lastDoseAt: null,
      interval: null,
    },
  ],
  measurements: [
    {
      id: 'm1',
      healthProfileId: 'p',
      sourceDocumentId: 'd1',
      kind: 'blood_pressure',
      measuredOn: '2026-12-10',
      measuredTime: '07:30',
      systolic: 128,
      diastolic: 82,
      pulse: 72,
      glucoseValue: null,
      glucoseUnit: null,
      manualWithoutSource: false,
      createdAt: '2026-12-10T00:30:00.000Z',
    },
    {
      id: 'm2',
      healthProfileId: 'p',
      sourceDocumentId: 'd2',
      kind: 'glucose',
      measuredOn: '2026-12-08',
      measuredTime: '07:15',
      systolic: null,
      diastolic: null,
      pulse: null,
      glucoseValue: 6.1,
      glucoseUnit: 'mmol/L',
      manualWithoutSource: false,
      createdAt: '2026-12-08T00:15:00.000Z',
    },
  ],
  latestLabResults: [
    {
      id: 'l1',
      healthProfileId: 'p',
      sourceDocumentId: 'd1',
      resultDate: '2026-12-01',
      testName: 'HbA1c',
      value: '6,4',
      unit: '%',
      referenceRange: '4,0 – 5,6',
      facility: 'BV Trung ương',
      manualWithoutSource: false,
      createdAt: '2026-12-01T08:00:00.000Z',
    },
  ],
  adherencePeriods: [
    {
      id: 'a1',
      healthProfileId: 'p',
      medicationName: 'Amlodipin 5 mg',
      status: 'taking',
      fromDate: '2026-10-01',
      toDate: null,
    },
    {
      id: 'a2',
      healthProfileId: 'p',
      medicationName: 'Paracetamol 500 mg',
      status: 'stopped',
      fromDate: '2026-09-12',
      toDate: '2026-09-16',
    },
  ],
  painIssues: [
    {
      region: 'knee',
      side: 'right',
      title: 'Đau khi đi cầu thang',
      status: 'tracking',
      resolvedOn: null,
      entries: [
        {
          recordedAt: '2026-12-09T12:00:00.000Z',
          level: 2,
          note: 'Nhẹ buổi sáng',
          createdBy: { accountId: 'acc1', displayName: 'Minh Anh' },
        },
        {
          recordedAt: '2026-12-10T12:00:00.000Z',
          level: 9,
          note: 'Sau khi leo dốc',
          createdBy: { accountId: 'acc1', displayName: 'Minh Anh' },
        },
      ],
      exercises: [
        {
          name: 'Co duỗi gối nhẹ',
          source: 'prescribed',
          prescriber: 'BS Hùng',
          startDate: '2026-12-01',
          endDate: null,
          note: '10 phút mỗi tối',
        },
      ],
    },
  ],
  disclaimer: 'Tài liệu tổng hợp từ gia đình, không phải chỉ định y khoa.',
};

describe('Chế độ đọc trên điện thoại — Tóm tắt tái khám (SPEC-024)', () => {
  it('TC-065: hiển thị đầy đủ thẻ đầu, 5 mục dữ liệu thật, đơn vị gốc BR-020 và chân trang miễn trừ BR-035', () => {
    const html = renderToStaticMarkup(<SummaryMobileReader summary={fullSummary} />);
    expect(html).toContain('AN GEN · Tóm tắt sức khỏe');
    expect(html).toContain('Mẹ Ngọc Lan');
    expect(html).toContain('61 tuổi');
    expect(html).toContain('11/09/2026 – 11/12/2026');
    expect(html).toContain('Thuốc đang dùng');
    expect(html).toContain('Amlodipin 5 mg');
    expect(html).toContain('Số đo trong khoảng');
    expect(html).toContain('128/82 mmHg');
    expect(html).toContain('72 lần/phút');
    expect(html).toContain('6,1 mmol/L');
    expect(html).toContain('Xét nghiệm gần nhất');
    expect(html).toContain('HbA1c');
    expect(html).toContain('4,0 – 5,6');
    expect(html).toContain('* Khoảng tham chiếu in trên phiếu của nơi xét nghiệm.');
    expect(html).toContain('Giai đoạn dùng thuốc');
    expect(html).toContain('Đang dùng');
    expect(html).toContain('Ngưng');
    expect(html).toContain('Đau nhức &amp; bài tập');
    expect(html).toContain('Đau khi đi cầu thang');
    expect(html).toContain('Co duỗi gối nhẹ');
    expect(html).toContain('Tài liệu tổng hợp từ gia đình, không phải chỉ định y khoa.');
    expect(html).toContain('Tạo ngày 11/12/2026');
  });

  it('TC-066/BR-049: ẩn hoàn toàn mục Số đo khi showsVitals === false (<16 tuổi) và giữ mục Đau nhức & bài tập', () => {
    const html = renderToStaticMarkup(
      <SummaryMobileReader summary={{ ...fullSummary, showsVitals: false }} />,
    );
    expect(html).not.toContain('Số đo trong khoảng');
    expect(html).not.toContain('Không có số đo đã duyệt trong khoảng này.');
    expect(html).not.toContain('128/82');
    expect(html).toContain('Đau nhức &amp; bài tập');
    expect(html).toContain('Thuốc đang dùng');
  });

  it('BR-033/BR-063: trạng thái rỗng từng mục rõ ràng, mọi mức đau dùng cùng kiểu trung tính và không từ cấm', () => {
    const html = renderToStaticMarkup(<SummaryMobileReader summary={fullSummary} />);
    const level2 = html.match(/<li[^>]*>[^<]*Mức 2\/10/)?.[0];
    const level9 = html.match(/<li[^>]*>[^<]*Mức 9\/10/)?.[0];
    expect(level2).toBeDefined();
    expect(level9).toBeDefined();
    expect(level2?.match(/class="([^"]+)"/)?.[1]).toBe(level9?.match(/class="([^"]+)"/)?.[1]);
    expect(html).not.toMatch(/bình thường|bất thường|nguy hiểm|tốt|xấu|cần chú ý/i);

    const emptyHtml = renderToStaticMarkup(
      <SummaryMobileReader
        summary={{
          ...fullSummary,
          profile: { ...fullSummary.profile, birthYear: null },
          currentMedications: [],
          measurements: [],
          latestLabResults: [],
          adherencePeriods: [],
          painIssues: [],
        }}
      />,
    );
    expect(emptyHtml).not.toContain('null tuổi');
    expect(emptyHtml).toContain('Không có thuốc đang dùng tại ngày tạo.');
    expect(emptyHtml).toContain('Không có số đo đã duyệt trong khoảng này.');
    expect(emptyHtml).toContain('Không có kết quả xét nghiệm.');
    expect(emptyHtml).toContain('Không có giai đoạn dùng thuốc trong khoảng này.');
    expect(emptyHtml).toContain('Không có ghi nhận đau nhức trong khoảng này.');
  });
});
