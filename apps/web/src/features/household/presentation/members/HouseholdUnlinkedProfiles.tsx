import type { ProfileListItem } from '@src/features/profiles/application/ports';
import { HouseholdUnlinkedProfileRow } from './HouseholdUnlinkedProfileRow';
import './household-unlinked-profiles.css';

type Props = {
  profiles: ProfileListItem[];
  onLinkProfile?: ((profile: ProfileListItem) => void) | undefined;
};

export function HouseholdUnlinkedProfiles({ profiles, onLinkProfile }: Props) {
  if (profiles.length === 0) return null;
  return (
    <section className="household-unlinked-profiles" aria-labelledby="household-unlinked-title">
      <div className="household-members-group-head">
        <h3 id="household-unlinked-title">Hồ sơ chưa liên kết tài khoản</h3>
        <span>{profiles.length} hồ sơ</span>
      </div>
      <p className="household-members-group-note">
        Các hồ sơ đang được quản lý hộ trong nhà, chưa gắn tài khoản đăng nhập riêng.
      </p>
      <ul className="household-members-list">
        {profiles.map((profile) => (
          <HouseholdUnlinkedProfileRow key={profile.id} profile={profile} onLinkProfile={onLinkProfile} />
        ))}
      </ul>
    </section>
  );
}
