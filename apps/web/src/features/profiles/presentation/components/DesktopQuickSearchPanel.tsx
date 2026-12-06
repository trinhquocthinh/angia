import type { NavigationItem, NavigationItemId } from '@src/shared/layout/navigationItems';
import type { HealthProfile } from '../../application/ports';
import { DesktopQuickSearchCard } from './DesktopQuickSearchCard';
import { DesktopQuickSearchProfiles } from './DesktopQuickSearchProfiles';

type Props = {
  panelId: string;
  listId: string;
  items: readonly NavigationItem[];
  activeId: NavigationItemId;
  profiles: HealthProfile[];
  totalProfiles: number;
  pendingCount?: number | undefined;
  filtering: boolean;
  activeIndex: number;
  onSelectProfile: (profile: HealthProfile) => void;
  onClose: () => void;
};

// Bảng bung đi nhanh 4 mục chính và danh sách hồ sơ trong nhà.
export function DesktopQuickSearchPanel({
  panelId,
  listId,
  items,
  activeId,
  profiles,
  totalProfiles,
  pendingCount,
  filtering,
  activeIndex,
  onSelectProfile,
  onClose,
}: Props) {
  const visibleProfiles = filtering ? profiles : profiles.slice(0, 4);
  return (
    <div id={panelId} role="region" aria-label="Bảng đi nhanh và tìm kiếm" className="quick-search-panel">
      {!filtering && (
        <>
          <div className="quick-search-head">
            <span className="quick-search-kicker">Đi nhanh tới {items.length} mục chính</span>
            <span className="quick-search-hint">Chọn mục hoặc gõ từ khóa để lọc</span>
          </div>
          <div className="quick-search-grid">
            {items.map((item) => (
              <DesktopQuickSearchCard
                key={item.id}
                item={item}
                active={activeId === item.id}
                profileCount={totalProfiles}
                pendingCount={pendingCount}
                onSelect={onClose}
              />
            ))}
          </div>
        </>
      )}
      {(filtering || visibleProfiles.length > 0) && (
        <>
          {!filtering && <div className="quick-search-divider" aria-hidden="true" />}
          <div className="quick-search-section-title">Hồ sơ trong nhà</div>
          <DesktopQuickSearchProfiles
            profiles={visibleProfiles}
            filtering={filtering}
            listId={listId}
            activeIndex={activeIndex}
            onSelect={onSelectProfile}
            onClose={onClose}
          />
        </>
      )}
    </div>
  );
}
