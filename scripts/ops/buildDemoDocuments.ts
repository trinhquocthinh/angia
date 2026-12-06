import {
  extractionPayloadSchema,
  type ExtractionPayload,
} from '../../packages/contracts/src/extraction/extractionPayloadSchema.js';
import { buildDemoMedications } from './buildDemoMedications.js';
import type { FakeDocument } from './buildFakeDocuments.js';
import { shiftIsoDay } from './seedFakeFamilyVitalsAndPain.js';

function lab(date: string, second: boolean): ExtractionPayload {
  return {
    type: 'lab_result',
    resultDate: date,
    facility: 'Phòng khám mẫu kiểm thử',
    items: [
      {
        testName: 'Glucose lúc đói',
        value: second ? '5.5' : '5.9',
        unit: 'mmol/L',
        referenceRange: '4.0 - 5.6',
      },
      {
        testName: 'Cholesterol toàn phần',
        value: second ? '4.8' : '5.1',
        unit: 'mmol/L',
        referenceRange: '< 5.2',
      },
      { testName: 'HbA1c', value: second ? '5.8' : '6.0', unit: '%', referenceRange: '4.0 - 6.0' },
    ],
  };
}

export function buildDemoDocuments(today: string, days: number): FakeDocument[] {
  const first = shiftIsoDay(today, -days);
  const facility = 'Phòng khám mẫu kiểm thử';
  const prescription: ExtractionPayload = {
    type: 'prescription',
    issuedDate: first,
    revisitDate: shiftIsoDay(today, 3),
    facility,
    diagnosis: 'Đơn mẫu kiểm thử',
    items: buildDemoMedications(days).map((m) => ({
      name: m.name,
      strength: m.strength,
      quantityPerDose: 1,
      doseUnit: m.doseUnit,
      // Hợp đồng OCR biểu diễn khi cần bằng buổi rỗng và ghi chú.
      slots: m.slots.filter((s): s is 'morning' | 'evening' => s === 'morning' || s === 'evening'),
      durationDays: m.durationDays,
      longTerm: m.longTerm,
      note: m.minIntervalText,
      totalQuantity: null,
    })),
  };
  const samples: Array<{
    title: string;
    date: string;
    payload: ExtractionPayload;
    status: FakeDocument['status'];
  }> = [
    { title: 'ĐƠN THUỐC MẪU', date: first, payload: prescription, status: 'approved' },
    { title: 'KẾT QUẢ XÉT NGHIỆM MẪU', date: first, payload: lab(first, false), status: 'approved' },
    {
      title: 'KẾT QUẢ XÉT NGHIỆM MẪU',
      date: shiftIsoDay(today, -7),
      payload: lab(shiftIsoDay(today, -7), true),
      status: 'approved',
    },
    {
      title: 'GIẤY HẸN TÁI KHÁM MẪU',
      date: today,
      payload: { ...prescription, issuedDate: today, items: [], diagnosis: null },
      status: 'approved',
    },
    {
      title: 'ĐƠN THUỐC CHỜ DUYỆT',
      date: shiftIsoDay(today, -1),
      payload: { ...prescription, issuedDate: shiftIsoDay(today, -1) },
      status: 'pending_review',
    },
  ];
  return samples.map(({ title, date, status, payload: raw }) => {
    const payload = extractionPayloadSchema.parse(raw);
    const lines =
      payload.type === 'prescription'
        ? [`Ngày hẹn: ${payload.revisitDate}`, ...payload.items.map((m) => `${m.name} — ${m.doseUnit ?? ''}`)]
        : payload.type === 'lab_result'
          ? payload.items.map((m) => `${m.testName}: ${m.value} ${m.unit}`)
          : [];
    return { date, status, payload, imageLines: [title, facility, date, ...lines] };
  });
}
