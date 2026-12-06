import { Link } from '@tanstack/react-router';
import { currentVietnamYear } from '../../application/currentVietnamYear';
import type { ProfileListItem } from '../../application/ports';
import { ProfileCardActions } from './ProfileCardActions';
import { ProfileCardHeader } from './ProfileCardHeader';
import { ProfileCardMetrics } from './ProfileCardMetrics';
import { ProfileConsentStatus } from './ProfileConsentStatus';

type ProfileCardProps = {
  profile: ProfileListItem;
  isOwn?: boolean;
  onConsent: (profile: ProfileListItem) => void;
  onLink: (profile: ProfileListItem) => void;
  onDelete: (profile: ProfileListItem) => void;
  onWithdraw?: (() => void) | undefined;
};

const primaryBtn =
  'inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-accent px-4 py-2 text-center text-button-primary font-semibold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus';
const secondaryBtn =
  'inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-border bg-surface px-3 py-2 text-center text-caption font-semibold text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus';

function ProfileCardTitle({ profile, isOwn }: { profile: ProfileListItem; isOwn: boolean }) {
  return (
    <Link
      to="/profiles/$profileId"
      params={{ profileId: profile.id }}
      className="block min-w-0 rounded-xl transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus"
    >
      {/* Tên dài cắt một dòng để các thẻ cùng hàng không lệch nhau; tên đầy đủ ở title. */}
      <div className="flex min-w-0 items-center gap-1.5">
        <h2
          title={profile.displayName}
          className="auth-heading min-w-0 truncate text-body font-bold text-text-primary group-hover:text-accent"
        >
          {profile.displayName}
        </h2>
        {isOwn && (
          <span className="shrink-0 rounded-full border border-border/50 bg-accent-soft px-2 py-0.5 text-caption font-bold text-accent">
            Của bạn
          </span>
        )}
      </div>
      {profile.birthYear !== null && (
        <p className="mt-1 text-caption text-text-secondary tabular-nums">
          {currentVietnamYear() - profile.birthYear} tuổi · Năm sinh {profile.birthYear}
        </p>
      )}
    </Link>
  );
}

// Thẻ hồ sơ 4 tầng đồng bộ theo mockup Page C (Định danh · Sổ chỉ số · Đồng thuận · Hành động).
export function ProfileCard({
  profile,
  isOwn = false,
  onConsent,
  onLink,
  onDelete,
  onWithdraw,
}: ProfileCardProps) {
  const action = profile.consentAction;
  const confirmed = profile.consentStatus === 'confirmed';
  return (
    <article className="profile-member-card group flex min-w-0 flex-col gap-3.5 p-5">
      <div className="flex flex-col gap-3">
        <ProfileCardHeader profile={profile} />
        <ProfileCardTitle profile={profile} isOwn={isOwn} />
      </div>
      <ProfileCardMetrics profile={profile} />
      {/* Ô đồng thuận giữ chiều cao tự nhiên; khoảng trống dư nằm dưới nó để vùng hành động thẳng hàng giữa các thẻ. */}
      <div className="flex flex-1 flex-col">
        <ProfileConsentStatus profile={profile} />
      </div>
      <div className="flex flex-col gap-2 border-t border-border/25 pt-2.5">
        {(action === 'attestation' || action === 'self') && (
          <button type="button" className={primaryBtn} onClick={() => onConsent(profile)}>
            <img
              src="/images/profiles/profile-shield-check.svg"
              alt=""
              width={16}
              height={16}
              loading="lazy"
              aria-hidden="true"
              className="profile-icon-on-accent shrink-0"
            />
            Xác nhận đồng ý
          </button>
        )}
        {!profile.hasLinkedAccount && (
          <button type="button" className={secondaryBtn} onClick={() => onLink(profile)}>
            <img
              src="/images/profiles/profile-link.svg"
              alt=""
              width={18}
              height={18}
              loading="lazy"
              aria-hidden="true"
              className="shrink-0"
            />
            Tạo link liên kết tài khoản
          </button>
        )}
        <ProfileCardActions
          profileId={profile.id}
          onDelete={() => onDelete(profile)}
          onWithdraw={confirmed ? onWithdraw : undefined}
        />
      </div>
    </article>
  );
}
