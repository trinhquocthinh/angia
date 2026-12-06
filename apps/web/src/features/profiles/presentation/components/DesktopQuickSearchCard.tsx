import { Link } from '@tanstack/react-router';
import { RoleNavigationIcon } from '@src/shared/layout/RoleNavigationIcon';
import type { NavigationItem } from '@src/shared/layout/navigationItems';
import { QUICK_SEARCH_DESCRIPTIONS } from './desktopQuickSearchMeta';

type Props = {
  item: NavigationItem;
  active: boolean;
  profileCount: number;
  pendingCount?: number | undefined;
  onSelect: () => void;
};

// Thẻ điểm đến 2x2 trong bảng đi nhanh trên header desktop.
export function DesktopQuickSearchCard({ item, active, profileCount, pendingCount, onSelect }: Props) {
  const hasPending = item.id === 'documents' && pendingCount !== undefined && pendingCount > 0;
  return (
    <Link
      to={item.to}
      search={item.to === '/' ? { view: item.id === 'profiles' ? 'profiles' : undefined } : {}}
      activeOptions={{ exact: true, includeSearch: true, explicitUndefined: true }}
      aria-current={active ? 'page' : undefined}
      data-active={active || undefined}
      data-attention={hasPending || undefined}
      className="quick-search-card"
      onClick={onSelect}
    >
      <span className="quick-search-card-icon" aria-hidden="true">
        <RoleNavigationIcon id={item.id} active={active} />
      </span>
      <span className="quick-search-card-body">
        <span className="quick-search-card-title">
          <span>{item.desktopLabel}</span>
          {active && <span className="quick-search-current">Đang mở</span>}
        </span>
        <span className="quick-search-card-sub">{QUICK_SEARCH_DESCRIPTIONS[item.id]}</span>
      </span>
      {hasPending && (
        <span className="quick-search-badge-warn">
          <span aria-hidden="true">{pendingCount}</span>
          <span className="sr-only">, {pendingCount} giấy tờ chờ duyệt</span>
        </span>
      )}
      {item.id === 'profiles' && (
        <span className="quick-search-badge-soft">
          <span aria-hidden="true">{profileCount}</span>
          <span className="sr-only">, {profileCount} hồ sơ</span>
        </span>
      )}
    </Link>
  );
}
