import { Link, useLocation } from '@tanstack/react-router';
import { activeNavigation } from './activeNavigation';
import { navigationItems } from './navigationItems';
import { RoleNavigationIcon } from './RoleNavigationIcon';
import './role-navigation.css';

type Props = {
  personal?: boolean;
  showToday?: boolean;
  pendingCount?: number | undefined;
  variant: 'topbar' | 'responsive';
};

export function RoleNavigation({ personal = false, showToday = true, pendingCount, variant }: Props) {
  const location = useLocation();
  const active = activeNavigation(location.pathname, location.search?.view, { showToday });
  return (
    <nav
      aria-label="Điều hướng chính"
      className={`role-navigation role-navigation-${variant}${variant === 'responsive' ? ' mobile-bottom-nav' : ''}`}
    >
      {navigationItems(personal, { showToday }).map((item) => {
        const isActive = active === item.id;
        return (
          <Link
            key={item.id}
            to={item.to}
            search={item.to === '/' ? { view: item.id === 'profiles' ? 'profiles' : undefined } : {}}
            activeOptions={{ exact: true, includeSearch: true, explicitUndefined: true }}
            aria-current={isActive ? 'page' : undefined}
            data-active={isActive}
            className="role-navigation-item"
          >
            <span className="role-navigation-icon-wrap" aria-hidden="true">
              <RoleNavigationIcon id={item.id} active={isActive} />
            </span>
            <span>{variant === 'topbar' ? item.desktopLabel : item.label}</span>
            {item.id === 'documents' && pendingCount !== undefined && pendingCount > 0 && (
              <span className="role-navigation-badge">
                <span aria-hidden="true">{pendingCount}</span>
                <span className="sr-only">, {pendingCount} giấy tờ chờ duyệt</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
