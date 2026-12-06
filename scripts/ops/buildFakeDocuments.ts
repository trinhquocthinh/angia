import type { ExtractionPayload } from '../../packages/contracts/src/extraction/extractionPayloadSchema.js';
import { FAKE_VITALS_PAIN_SAMPLES as samples, shiftIsoDay } from './seedFakeFamilyVitalsAndPain.js';

type Prescription = Extract<ExtractionPayload, { type: 'prescription' }>;
export interface FakeDocument {
  status: 'approved' | 'pending_review';
  date: string;
  payload: ExtractionPayload;
  imageLines: string[];
}

function medication(name: string): Prescription['items'][number] {
  return {
    name,
    strength: '500 mg',
    quantityPerDose: 1,
    doseUnit: 'viên',
    slots: ['morning', 'evening'],
    durationDays: 30,
    longTerm: false,
    note: null,
    totalQuantity: null,
  };
}

function buildPrescription(today: string): Prescription {
  const issuedDate = shiftIsoDay(today, -7);
  return {
    type: 'prescription',
    issuedDate,
    revisitDate: today,
    facility: samples.facility,
    diagnosis: 'Đơn mẫu kiểm thử',
    items: [
      medication(samples.fixedMedName),
      {
        ...medication('Paracetamol mẫu'),
        slots: [],
        durationDays: null,
        longTerm: true,
        note: 'Dùng khi cần, cách 4-6 giờ',
      },
    ],
  };
}

function buildLab(today: string): Extract<ExtractionPayload, { type: 'lab_result' }> {
  const resultDate = shiftIsoDay(today, -14);
  return {
    type: 'lab_result',
    resultDate,
    facility: samples.facility,
    items: [
      { testName: samples.labGlucoseName, value: '5.4', unit: 'mmol/L', referenceRange: '4.0 - 5.6' },
      { testName: samples.labCholesterolName, value: '4.8', unit: 'mmol/L', referenceRange: '< 5.2' },
    ],
  };
}

function document(
  status: FakeDocument['status'],
  date: string,
  payload: FakeDocument['payload'],
  title: string,
): FakeDocument {
  const lines =
    payload.type === 'prescription'
      ? [`Ngày hẹn: ${payload.revisitDate}`, ...payload.items.map((i) => i.name)]
      : payload.type === 'lab_result'
        ? payload.items.map((i) => `${i.testName}: ${i.value} ${i.unit}`)
        : [];
  return { status, date, payload, imageLines: [title, date, ...lines] };
}

export function buildFakeDocuments(today: string): FakeDocument[] {
  const prescription = buildPrescription(today);
  const lab = buildLab(today);
  const appointment: Prescription = {
    ...prescription,
    issuedDate: today,
    revisitDate: shiftIsoDay(today, 7),
    diagnosis: null,
    items: [],
  };
  const pending: Prescription = {
    ...prescription,
    issuedDate: shiftIsoDay(today, -2),
    items: [...prescription.items, medication('Vitamin C mẫu')],
  };
  return [
    document('approved', prescription.issuedDate!, prescription, 'ĐƠN THUỐC MẪU'),
    document('approved', lab.resultDate!, lab, 'KẾT QUẢ XÉT NGHIỆM MẪU'),
    document('approved', today, appointment, 'GIẤY HẸN TÁI KHÁM MẪU'),
    document('pending_review', pending.issuedDate!, pending, 'ĐƠN THUỐC CHỜ DUYỆT'),
    document('pending_review', today, { ...lab, resultDate: today }, 'XÉT NGHIỆM CHỜ DUYỆT'),
  ];
}
