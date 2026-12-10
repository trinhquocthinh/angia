import { Link } from '@tanstack/react-router';
import { ProfileTabsMore } from './ProfileTabsMore';
import { TabUnderline } from './TabUnderline';

const PRIMARY_TABS = [
  { key: 'health', label: 'Sức khỏe', to: '/profiles/$profileId' },
  { key: 'medications', label: 'Thuốc', to: '/profiles/$profileId/medications' },
  { key: 'revisits', label: 'Tái khám', to: '/profiles/$profileId/revisits' },
  { key: 'documents', label: 'Giấy tờ', to: '/profiles/$profileId/documents' },
] as const;

const SECONDARY_TABS = [
  { key: 'timeline', label: 'Dòng thời gian', to: '/profiles/$profileId/timeline' },
  { key: 'pain', label: 'Đau nhức', to: '/profiles/$profileId/pain' },
  { key: 'lab-results', label: 'Xét nghiệm', to: '/profiles/$profileId/lab-results' },
  { key: 'temperatures', label: 'Nhiệt độ', to: '/profiles/$profileId/temperatures' },
  { key: 'guardians', label: 'Người giám hộ', to: '/profiles/$profileId/guardians' },
] as const;

export type ProfileTabKey = (typeof PRIMARY_TABS | typeof SECONDARY_TABS)[number]['key'];

export function ProfileTabs({
  profileId,
  active,
  showsVitals = true,
  showsGuardians = false,
}: {
  profileId: string;
  active: ProfileTabKey;
  showsVitals?: boolean;
  showsGuardians?: boolean;
}) {
  const primary = showsVitals ? PRIMARY_TABS : [SECONDARY_TABS[3], ...PRIMARY_TABS.slice(1)];
  const secondary = SECONDARY_TABS.filter(
    (tab) => (tab.key !== 'temperatures' || showsVitals) && (tab.key !== 'guardians' || showsGuardians),
  );
  const activeSecondary = secondary.find((tab) => tab.key === active);
  return (
    <nav aria-label="Các mục hồ sơ" className="profile-tabs-pillbar">
      {primary.map((tab) => (
        <Link
          key={tab.key}
          to={tab.to}
          params={{ profileId }}
          search={tab.key === 'health' ? { section: 'health' } : {}}
          activeOptions={{ exact: true, includeSearch: true }}
          viewTransition={false}
          aria-current={tab.key === active ? 'page' : undefined}
          className="profile-tab-pill"
        >
          {tab.label}
          <TabUnderline active={tab.key === active} />
        </Link>
      ))}
      {/* Hiện tên tab phụ đang mở (đồng nhất SelfTabs, quyết định owner 2026-12-10 E37-S2-T8). */}
      <ProfileTabsMore label={activeSecondary?.label ?? 'Thêm'} active={Boolean(activeSecondary)}>
        {secondary.map((tab) => (
          <Link
            key={tab.key}
            to={tab.to}
            params={{ profileId }}
            search={{}}
            activeOptions={{ exact: true, includeSearch: true }}
            viewTransition={false}
            aria-current={tab.key === active ? 'page' : undefined}
          >
            {tab.label}
          </Link>
        ))}
      </ProfileTabsMore>
    </nav>
  );
}
