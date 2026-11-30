import { ProfileAgeAvatar } from './ProfileAgeAvatar';
import { ProfileBasisBadge } from './ProfileBasisBadge';
import type { ProfileListItem } from '../../application/ports';

const TOP_PILL = {
  confirmed: { label: 'Đã đồng thuận', icon: '/images/profiles/profile-shield-check.svg', tone: 'confirmed' },
  pending: { label: 'Chờ đồng thuận', icon: '/images/profiles/profile-consent-wait.svg', tone: 'warning' },
  invited: { label: 'Chờ đồng thuận', icon: '/images/profiles/profile-consent-wait.svg', tone: 'warning' },
  declined: { label: 'Đã từ chối', icon: '/images/profiles/profile-consent-alert.svg', tone: 'danger' },
  withdrawn: { label: 'Đã rút', icon: '/images/profiles/profile-consent-alert.svg', tone: 'danger' },
} as const;

export function ProfileCardHeader({ profile }: { profile: ProfileListItem }) {
  const pill = TOP_PILL[profile.consentStatus];
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <span className="profile-porcelain-avatar" aria-hidden="true">
        <ProfileAgeAvatar displayName={profile.displayName} birthYear={profile.birthYear} size={56} />
      </span>
      <div className="flex min-w-0 flex-col items-end gap-1.5">
        <span className={`profile-consent-pill profile-consent-pill-${pill.tone}`}>
          <img
            src={pill.icon}
            alt=""
            width={15}
            height={15}
            loading="lazy"
            aria-hidden="true"
            className="shrink-0"
          />
          {pill.label}
        </span>
        <ProfileBasisBadge basis={profile.consentBasis} />
      </div>
    </div>
  );
}
