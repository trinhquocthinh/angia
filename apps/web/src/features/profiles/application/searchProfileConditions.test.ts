import type { CurrentMedicationCourse, PainIssueSummary, PrescriptionListItem } from '@angia/contracts';
import { describe, expect, it } from 'vitest';
import { extractRecentDiagnoses, searchProfileConditions } from './searchProfileConditions';

const prescription = (patch: Partial<PrescriptionListItem>): PrescriptionListItem => ({
  id: 'p-1',
  issuedDate: '2026-11-10',
  facility: 'Bệnh viện Đại học Y Dược',
  diagnosis: 'Tăng huyết áp vô căn',
  itemCount: 3,
  revisitDate: '2026-12-10',
  origin: 'document',
  ...patch,
});

const medication = (patch: Partial<CurrentMedicationCourse>): CurrentMedicationCourse => ({
  id: 'm-1',
  healthProfileId: 'prof-1',
  prescriptionItemId: null,
  source: 'prescription',
  name: 'Amlodipin',
  strength: '5mg',
  quantityPerDose: 1,
  doseUnit: 'viên',
  slots: ['morning'],
  startDate: '2026-11-10',
  endDate: '2026-12-10',
  status: 'active',
  prescriptionIssuedDate: '2026-11-10',
  prescriptionId: null,
  prescriptionDiagnosis: null,
  prescriptionFacility: null,
  lastDoseAt: null,
  interval: null,
  ...patch,
});

const painIssue = (patch: Partial<PainIssueSummary>): PainIssueSummary => ({
  id: 'pain-1',
  region: 'knee',
  side: 'left',
  title: 'Đau khớp gối khi leo cầu thang',
  status: 'tracking',
  resolvedOn: null,
  lastEntry: { level: 5, recordedAt: '2026-11-12T08:00:00Z' },
  entryCount: 4,
  exerciseCount: 1,
  createdBy: { accountId: 'acc-1', displayName: 'Lan' },
  updatedAt: '2026-11-12T08:00:00Z',
  updatedBy: { accountId: 'acc-1', displayName: 'Lan' },
  ...patch,
});

describe('Tìm bệnh trong hồ sơ (searchProfileConditions)', () => {
  it('tìm không dấu khớp chẩn đoán trên đơn thuốc, thuốc đang dùng và sổ đau nhức', () => {
    const data = {
      prescriptions: [
        prescription({ id: 'p-1', diagnosis: 'Tăng huyết áp vô căn' }),
        prescription({ id: 'p-2', diagnosis: 'Viêm họng cấp', facility: 'Phòng khám Minh An' }),
      ],
      medications: [medication({ id: 'm-1', name: 'Amlodipin', strength: '5mg' })],
      painIssues: [painIssue({ id: 'pain-1', title: 'Đau khớp gối khi leo cầu thang' })],
    };

    const byDiagnosis = searchProfileConditions('tang huyet ap', data);
    expect(byDiagnosis).toHaveLength(1);
    expect(byDiagnosis[0]).toMatchObject({ kind: 'prescription', id: 'p-1', title: 'Tăng huyết áp vô căn' });

    const byMed = searchProfileConditions('amlodipin', data);
    expect(byMed).toHaveLength(1);
    expect(byMed[0]).toMatchObject({ kind: 'medication', id: 'm-1', title: 'Amlodipin 5mg' });

    const byPain = searchProfileConditions('khop goi', data);
    expect(byPain).toHaveLength(1);
    expect(byPain[0]).toMatchObject({ kind: 'pain', id: 'pain-1' });
  });

  it('từ khóa rỗng trả về danh sách rỗng', () => {
    const results = searchProfileConditions('   ', {
      prescriptions: [prescription({})],
      medications: [medication({})],
      painIssues: [painIssue({})],
    });
    expect(results).toEqual([]);
  });

  it('trích xuất danh sách chẩn đoán gần đây không trùng lặp theo thứ tự mới nhất', () => {
    const diagnoses = extractRecentDiagnoses([
      prescription({ id: 'p-1', issuedDate: '2026-10-01', diagnosis: 'Viêm dạ dày' }),
      prescription({ id: 'p-2', issuedDate: '2026-11-15', diagnosis: 'Tăng huyết áp' }),
      prescription({ id: 'p-3', issuedDate: '2026-11-01', diagnosis: '  tăng huyết áp  ' }),
      prescription({ id: 'p-4', issuedDate: '2026-11-20', diagnosis: null }),
    ]);
    expect(diagnoses).toEqual(['Tăng huyết áp', 'Viêm dạ dày']);
  });
});
