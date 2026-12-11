const SECTIONS = [
  { key: 'today', label: 'Thuốc hôm nay' },
  { key: 'revisits', label: 'Lịch hẹn' },
  { key: 'timeline', label: 'Dòng thời gian' },
  { key: 'health', label: 'Diễn biến sức khỏe' },
  { key: 'lab-results', label: 'Kết quả xét nghiệm' },
  { key: 'temperatures', label: 'Nhiệt độ' },
  { key: 'pain', label: 'Đau nhức' },
] as const;

export type SelfSectionKey = (typeof SECTIONS)[number]['key'];

// BR-049: hồ sơ không hiện số đo thì không có mục biểu đồ.
function selfSections(showsVitals: boolean) {
  return SECTIONS.filter((item) => item.key !== 'health' || showsVitals);
}

export function parseSelfSection(value: unknown): SelfSectionKey | undefined {
  return SECTIONS.find((item) => item.key === value)?.key;
}

export type SelfSectionPath =
  | '/me/medications'
  | '/me/revisits'
  | '/me/timeline'
  | '/me/health'
  | '/me/lab-results'
  | '/me/temperatures'
  | '/me/pain';

const SECTION_PATHS: Record<SelfSectionKey, SelfSectionPath> = {
  today: '/me/medications',
  revisits: '/me/revisits',
  timeline: '/me/timeline',
  health: '/me/health',
  'lab-results': '/me/lab-results',
  temperatures: '/me/temperatures',
  pain: '/me/pain',
};

export function selfSectionPath(section: SelfSectionKey | undefined): SelfSectionPath {
  return SECTION_PATHS[section ?? 'today'];
}

export function resolveSelfSection(
  section: SelfSectionKey | undefined,
  showsVitals: boolean,
): SelfSectionKey {
  return selfSections(showsVitals).find((item) => item.key === section)?.key ?? 'today';
}
