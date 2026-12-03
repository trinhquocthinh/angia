import { Link } from '@tanstack/react-router';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import { currentVietnamYear } from '../../application/currentVietnamYear';
import { ProfileConsentStatus } from './ProfileConsentStatus';
import { ProfileCardActions } from './ProfileCardActions';
import { ProfileCardHeader } from './ProfileCardHeader';
import type { ProfileListItem } from '../../application/ports';

type ProfileCardProps = {
  profile: ProfileListItem;
  isOwn?: boolean;
  onConsent: (profile: ProfileListItem) => void;
  onLink: (profile: ProfileListItem) => void;
  onDelete: (profile: ProfileListItem) => void;
  onWithdraw?: (() => void) | undefined;
};

const primaryBtn =
  'mt-3 inline-flex min-h-btn w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-2.5 text-center text-button-primary font-semibold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus';
const secondaryBtn =
  'mt-2.5 inline-flex min-h-btn w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-border/50 bg-bg px-4 py-2 text-center text-button-secondary font-semibold text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus';

function ProfileCardTitle({ profile, isOwn }: { profile: ProfileListItem; isOwn: boolean }) {
  return (
    <Link
      to="/profiles/$profileId"
      params={{ profileId: profile.id }}
      className="mb-4 block min-w-0 rounded-xl transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h2 className="auth-heading break-words text-heading-2 font-semibold text-text-primary group-hover:text-accent">
          {profile.displayName}
        </h2>
        {isOwn && (
          <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-caption font-semibold text-accent">
            Của bạn
          </span>
        )}
        {profile.birthYear !== null && (
          <span className="text-caption font-medium text-text-secondary">
            {currentVietnamYear() - profile.birthYear} tuổi
          </span>
        )}
      </div>
      {profile.birthYear !== null && (
        <p className="mt-0.5 text-caption text-text-secondary">Năm sinh {profile.birthYear}</p>
      )}
    </Link>
  );
}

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
    <article className="profile-member-card group flex flex-col p-5 md:p-6">
      <ProfileCardHeader profile={profile} />
      <ProfileCardTitle profile={profile} isOwn={isOwn} />
      <div className="h-px w-full bg-surface-container" aria-hidden="true" />
      <ProfileConsentStatus profile={profile} />
      {(action === 'attestation' || action === 'self') && (
        <button type="button" className={primaryBtn} onClick={() => onConsent(profile)}>
          <AdminIcon name="check_circle" size={18} />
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
    </article>
  );
}
