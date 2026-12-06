import { Link } from '@tanstack/react-router';
import type { ProfileListItem } from '@src/features/profiles/application/ports';
import { ProfileAgeAvatar } from '@src/features/profiles/presentation/components/ProfileAgeAvatar';

type Props = {
  profile: ProfileListItem;
  onLinkProfile?: ((profile: ProfileListItem) => void) | undefined;
};

export function HouseholdUnlinkedProfileRow({ profile, onLinkProfile }: Props) {
  return (
    <li className="household-member-item household-unlinked-profile">
      <div className="household-member-row-main">
        <span className="household-member-avatar household-member-avatar-md" aria-hidden="true">
          <ProfileAgeAvatar displayName={profile.displayName} birthYear={profile.birthYear} size={48} />
        </span>
        <div className="household-unlinked-profile-identity">
          <span className="household-member-name">{profile.displayName}</span>
        </div>
      </div>
      <div className="household-unlinked-profile-actions">
        <Link
          to="/profiles/$profileId"
          params={{ profileId: profile.id }}
          aria-label={`Xem hồ sơ ${profile.displayName}`}
        >
          Xem hồ sơ
        </Link>
        {onLinkProfile && (
          <button
            type="button"
            aria-label={`Mời liên kết tài khoản cho ${profile.displayName}`}
            onClick={() => onLinkProfile(profile)}
          >
            Mời liên kết
          </button>
        )}
      </div>
    </li>
  );
}
