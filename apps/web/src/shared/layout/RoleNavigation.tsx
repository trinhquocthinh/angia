import { Fragment } from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import { activeNavigation } from './activeNavigation';
import { navigationItems } from './navigationItems';
import { RoleNavigationAddLink } from './RoleNavigationAddLink';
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
  const showQuickAdd = variant === 'responsive' && !personal;
  const isUploadActive = showQuickAdd && location.pathname === '/upload';
  const active = isUploadActive
    ? null
    : activeNavigation(location.pathname, location.search?.view, { showToday });
  const items = navigationItems(personal, { showToday });
  return (
    <nav
      aria-label="Điều hướng chính"
      className={`role-navigation role-navigation-${variant}${variant === 'responsive' ? ' mobile-bottom-nav' : ''}`}
    >
      {items.map((item) => {
        const isActive = active === item.id;
        return (
          <Fragment key={item.id}>
            {showQuickAdd && item.id === 'documents' && <RoleNavigationAddLink active={isUploadActive} />}
            <Link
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
          </Fragment>
        );
      })}
    </nav>
  );
}
