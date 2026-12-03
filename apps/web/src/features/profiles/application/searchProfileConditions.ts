import {
  bodyRegions,
  type CurrentMedicationCourse,
  type PainIssueSummary,
  type PrescriptionListItem,
} from '@angia/contracts';

export type ProfileConditionSource = {
  prescriptions: readonly PrescriptionListItem[];
  medications: readonly CurrentMedicationCourse[];
  painIssues: readonly PainIssueSummary[];
};

export type ProfileConditionMatch = {
  kind: 'prescription' | 'medication' | 'pain';
  id: string;
  title: string;
  subtitle: string;
  badge: string;
};

const SIDE_LABELS = { left: 'trái', right: 'phải', center: null } as const;

function normalizeText(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLocaleLowerCase('vi').trim();
}

function formatIsoDay(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return day && month && year ? `${day}/${month}/${year}` : isoDate;
}

function painLocationLabel(issue: PainIssueSummary): string {
  const region = bodyRegions[issue.region].label;
  return [region, SIDE_LABELS[issue.side]].filter(Boolean).join(' · ');
}

function matchPrescriptions(
  needle: string,
  prescriptions: readonly PrescriptionListItem[],
): ProfileConditionMatch[] {
  return [...prescriptions]
    .sort((a, b) => b.issuedDate.localeCompare(a.issuedDate))
    .filter((item) => {
      const haystack = normalizeText(`${item.diagnosis ?? ''} ${item.facility ?? ''}`);
      return haystack.includes(needle);
    })
    .map((item) => ({
      kind: 'prescription',
      id: item.id,
      title: item.diagnosis?.trim() || item.facility?.trim() || `Đơn ngày ${formatIsoDay(item.issuedDate)}`,
      subtitle: [
        `Đơn ${formatIsoDay(item.issuedDate)}`,
        item.diagnosis && item.facility ? item.facility : null,
        `${item.itemCount} dòng thuốc`,
      ]
        .filter(Boolean)
        .join(' · '),
      badge: 'Chẩn đoán / Đơn thuốc',
    }));
}

function matchMedications(
  needle: string,
  medications: readonly CurrentMedicationCourse[],
): ProfileConditionMatch[] {
  return medications
    .filter((course) => normalizeText(`${course.name} ${course.strength ?? ''}`).includes(needle))
    .map((course) => ({
      kind: 'medication',
      id: course.id,
      title: [course.name, course.strength].filter(Boolean).join(' '),
      subtitle: course.prescriptionIssuedDate
        ? `Theo đơn ${formatIsoDay(course.prescriptionIssuedDate)}`
        : 'Thuốc tự khai báo',
      badge: 'Thuốc đang dùng',
    }));
}

function matchPainIssues(needle: string, painIssues: readonly PainIssueSummary[]): ProfileConditionMatch[] {
  return painIssues
    .filter((issue) => normalizeText(`${issue.title ?? ''} ${painLocationLabel(issue)}`).includes(needle))
    .map((issue) => {
      const location = painLocationLabel(issue);
      return {
        kind: 'pain',
        id: issue.id,
        title: issue.title?.trim() || location,
        subtitle: [issue.title ? location : null, `${issue.entryCount} lần ghi`].filter(Boolean).join(' · '),
        badge: 'Sổ đau nhức',
      };
    });
}

// Tìm bệnh, chẩn đoán, tên thuốc và vùng đau trong dữ liệu đã lưu của hồ sơ (trung tính theo BR-033).
export function searchProfileConditions(
  query: string,
  source: ProfileConditionSource,
  limit = 12,
): ProfileConditionMatch[] {
  const needle = normalizeText(query);
  if (!needle) return [];
  return [
    ...matchPrescriptions(needle, source.prescriptions),
    ...matchMedications(needle, source.medications),
    ...matchPainIssues(needle, source.painIssues),
  ].slice(0, limit);
}

// Danh sách chẩn đoán nguyên văn ghi trên các đơn thuốc gần đây để bấm lọc nhanh.
export function extractRecentDiagnoses(prescriptions: readonly PrescriptionListItem[], limit = 6): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const sorted = [...prescriptions].sort((a, b) => b.issuedDate.localeCompare(a.issuedDate));
  for (const item of sorted) {
    const label = item.diagnosis?.trim();
    if (!label) continue;
    const key = normalizeText(label);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(label);
    if (result.length >= limit) break;
  }
  return result;
}
