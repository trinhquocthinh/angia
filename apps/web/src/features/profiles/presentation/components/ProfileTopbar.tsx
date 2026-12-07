import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { SeasonalLogoHat } from '@src/shared/seasonal/SeasonalLogoHat';
import { SeasonalSnowEdge } from '@src/shared/seasonal/SeasonalSnowEdge';
import { NotificationLink } from '@src/shared/ui/NotificationLink';
import type { HealthProfile } from '../../application/ports';
import { DesktopQuickSearch } from './DesktopQuickSearch';
import './profile-topbar.css';

type Props = {
  profiles: HealthProfile[];
  hasFamily: boolean;
  account: ReactNode;
  personal: boolean;
  showSearch: boolean;
  pendingCount?: number | undefined;
  showToday?: boolean | undefined;
};

// Header desktop (>= lg) theo phương án C: tìm kiếm kiêm bảng đi nhanh 4 mục.
export function ProfileTopbar(props: Props) {
  return (
    <header className="profile-topbar sticky top-0 z-50 hidden shrink-0 lg:block">
      <div className="profile-topbar-shell">
        <SeasonalSnowEdge variant="header" />
        <a
          href="/"
          className="profile-topbar-brand"
          title="Về trang chủ Liều trong tuần"
          aria-label="Về trang chủ Liều trong tuần"
        >
          <span className="relative inline-flex h-[42px] w-[42px] shrink-0">
            <img src="/logo.webp" alt="" className="profile-topbar-logo" />
            <SeasonalLogoHat />
          </span>
          <span className="profile-topbar-brand-text">
            <span className="profile-topbar-brand-name">ANGEN</span>
            <span className="profile-topbar-brand-sub">Sổ tay sức khỏe gia đình</span>
          </span>
        </a>
        <div className="profile-topbar-search">
          {props.hasFamily && !props.personal && props.showSearch && (
            <DesktopQuickSearch
              profiles={props.profiles}
              pendingCount={props.pendingCount}
              showToday={props.showToday}
            />
          )}
        </div>
        <div className="profile-topbar-actions">
          {props.hasFamily && !props.personal && (
            <Link to="/upload" className="profile-topbar-add">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
              <span>Thêm đơn</span>
            </Link>
          )}
          {props.hasFamily && <NotificationLink />}
          {props.hasFamily && <span className="profile-topbar-divider" aria-hidden="true" />}
          {props.account}
        </div>
      </div>
    </header>
  );
}
