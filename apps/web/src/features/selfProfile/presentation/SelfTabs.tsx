import { Link } from '@tanstack/react-router';
import { ProfileTabsMore } from '@src/features/measurements/presentation/components/ProfileTabsMore';
import { TabUnderline } from '@src/features/measurements/presentation/components/TabUnderline';
import type { SelfSectionKey } from '../application/selfSections';

const LABELS: Record<SelfSectionKey, string> = {
  health: 'Sức khỏe',
  today: 'Thuốc',
  revisits: 'Tái khám',
  timeline: 'Dòng thời gian',
  pain: 'Đau nhức',
  'lab-results': 'Xét nghiệm',
  temperatures: 'Nhiệt độ',
};
const SECONDARY_KEYS: SelfSectionKey[] = ['timeline', 'pain', 'lab-results', 'temperatures'];

export function SelfTabs({ active, showsVitals }: { active: SelfSectionKey; showsVitals: boolean }) {
  const primary: SelfSectionKey[] = [showsVitals ? 'health' : 'temperatures', 'today', 'revisits'];
  const secondary = SECONDARY_KEYS.filter((key) => !primary.includes(key));
  const selected = secondary.includes(active);
  return (
    <nav aria-label="Các mục hồ sơ của tôi" className="profile-tabs-pillbar">
      {primary.map((key) => (
        <Link
          key={key}
          to="/my-profile"
          search={key === 'today' ? {} : { section: key }}
          activeOptions={{ exact: true, includeSearch: true }}
          viewTransition={false}
          aria-current={key === active ? 'page' : undefined}
          className="profile-tab-pill"
        >
          {LABELS[key]}
          <TabUnderline active={key === active} />
        </Link>
      ))}
      <ProfileTabsMore label={selected ? LABELS[active] : 'Thêm'} active={selected}>
        {secondary.map((key) => (
          <Link
            key={key}
            to="/my-profile"
            search={{ section: key }}
            activeOptions={{ exact: true, includeSearch: true }}
            viewTransition={false}
            aria-current={key === active ? 'page' : undefined}
          >
            {LABELS[key]}
          </Link>
        ))}
      </ProfileTabsMore>
    </nav>
  );
}
