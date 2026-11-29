import { useRef, type KeyboardEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { AdminIcon, type AdminIconName } from '@src/features/family/presentation/components/AdminIcon';
import { GUIDE_ROLE_OPTIONS } from '../../content/guideSections';
import type { TourRole } from '../../domain/tourRole';

const ROLE_ICONS: Record<TourRole, AdminIconName> = {
  owner: 'home_health',
  co_manager: 'group',
  member: 'person',
};

function handleRoleTabKeyDown(
  event: KeyboardEvent<HTMLButtonElement>,
  index: number,
  tabs: (HTMLButtonElement | null)[],
  onSelectRole: (role: TourRole) => void,
) {
  const count = GUIDE_ROLE_OPTIONS.length;
  let nextIndex = -1;
  if (event.key === 'ArrowRight') nextIndex = (index + 1) % count;
  else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count;
  else if (event.key === 'Home') nextIndex = 0;
  else if (event.key === 'End') nextIndex = count - 1;
  if (nextIndex < 0) return;
  event.preventDefault();
  const nextOption = GUIDE_ROLE_OPTIONS[nextIndex]!;
  onSelectRole(nextOption.role);
  tabs[nextIndex]?.focus();
}

interface HelpHeroProps {
  role: TourRole;
  hasFamily: boolean;
  onSelectRole: (role: TourRole) => void;
}

function RoleTabs({ role, onSelectRole }: { role: TourRole; onSelectRole: (role: TourRole) => void }) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  return (
    <div role="tablist" aria-label="Chọn vai trò hướng dẫn" className="help-role-tabs">
      {GUIDE_ROLE_OPTIONS.map((option, index) => {
        const active = option.role === role;
        return (
          <button
            key={option.role}
            ref={(node) => {
              tabRefs.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`help-tab-${option.role}`}
            tabIndex={active ? 0 : -1}
            aria-selected={active}
            aria-controls="help-role-panel"
            className={`help-role-tab${active ? ' help-role-tab-active' : ''}`}
            onClick={() => onSelectRole(option.role)}
            onKeyDown={(event) => handleRoleTabKeyDown(event, index, tabRefs.current, onSelectRole)}
          >
            <AdminIcon name={ROLE_ICONS[option.role]} size={18} />
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function HelpHero({ role, hasFamily, onSelectRole }: HelpHeroProps) {
  return (
    <header className="help-hero">
      <div className="help-hero-top">
        <div className="help-hero-copy">
          <span className="help-eyebrow">
            <AdminIcon name="info" size={16} />
            Trợ giúp &amp; Đồng hành
          </span>
          <h1 className="auth-heading help-heading">Hướng dẫn sử dụng</h1>
          <p className="help-subtitle">Xem từng bước thao tác theo vai trò của bạn trong gia đình.</p>
        </div>

        {hasFamily ? (
          <Link to="/" search={{ tour: 1 }} className="help-tour-btn">
            <span className="help-tour-play" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
            Xem lại hướng dẫn nhanh
          </Link>
        ) : (
          <p className="help-no-family-note">
            Tạo nhà hoặc tham gia nhà để mở hướng dẫn nhanh trên màn hình chính.
          </p>
        )}
      </div>

      <div className="help-role-bar">
        <RoleTabs role={role} onSelectRole={onSelectRole} />

        <p className="help-privacy-note">
          <AdminIcon name="shield" size={16} />
          <span>Dữ liệu lưu trữ độc lập theo từng tài khoản gia đình</span>
        </p>
      </div>
    </header>
  );
}
