import { Link } from '@tanstack/react-router';
import type { HealthProfile } from '../../application/ports';

type Props = {
  profiles: HealthProfile[];
  filtering: boolean;
  listId: string;
  activeIndex: number;
  onSelect: (profile: HealthProfile) => void;
  onClose: () => void;
};

function renderProfileBody(profile: HealthProfile) {
  const initial = profile.displayName.trim().slice(0, 1).toLocaleUpperCase('vi');
  return (
    <>
      <span className="quick-search-profile-avatar" aria-hidden="true">
        {initial}
      </span>
      <span className="quick-search-profile-copy">
        <span className="quick-search-profile-name">{profile.displayName}</span>
        {profile.birthYear && <span className="quick-search-profile-meta">Năm sinh {profile.birthYear}</span>}
      </span>
    </>
  );
}

// Danh sách hồ sơ trong nhà hoặc kết quả lọc theo tên trong bảng đi nhanh desktop.
export function DesktopQuickSearchProfiles({
  profiles,
  filtering,
  listId,
  activeIndex,
  onSelect,
  onClose,
}: Props) {
  if (!filtering) {
    return (
      <ul className="quick-search-profile-list">
        {profiles.map((profile) => (
          <li key={profile.id}>
            <Link
              to="/profiles/$profileId"
              params={{ profileId: profile.id }}
              className="quick-search-profile-item"
              onClick={onClose}
            >
              {renderProfileBody(profile)}
            </Link>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul id={listId} role="listbox" aria-label="Hồ sơ trong nhà" className="quick-search-profile-list">
      {profiles.length === 0 ? (
        <li className="quick-search-empty">Không có hồ sơ trùng tên.</li>
      ) : (
        profiles.map((profile, index) => (
          <li
            key={profile.id}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === activeIndex}
            data-active={index === activeIndex || undefined}
            className="quick-search-profile-item"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onSelect(profile)}
          >
            {renderProfileBody(profile)}
          </li>
        ))
      )}
    </ul>
  );
}
