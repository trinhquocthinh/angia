import type { ReactNode } from 'react';
import { AdminIcon, type AdminIconName } from '@src/features/family/presentation/components/AdminIcon';
import { currentVietnamYear } from '../../application/currentVietnamYear';
import type { HealthProfile } from '../../application/ports';
import { ProfileAgeAvatar } from './ProfileAgeAvatar';

const CONSENT_PILL: Record<
  HealthProfile['consentStatus'],
  { label: string; asset: string; icon: AdminIconName; tone: 'confirmed' | 'warning' | 'danger' }
> = {
  confirmed: {
    label: 'Đã đồng thuận',
    asset: '/images/profiles/profile-shield-check.svg',
    icon: 'check_circle',
    tone: 'confirmed',
  },
  pending: {
    label: 'Chờ đồng thuận',
    asset: '/images/profiles/profile-consent-wait.svg',
    icon: 'pending_actions',
    tone: 'warning',
  },
  invited: {
    label: 'Chờ đồng thuận',
    asset: '/images/profiles/profile-consent-wait.svg',
    icon: 'pending_actions',
    tone: 'warning',
  },
  declined: {
    label: 'Đã từ chối',
    asset: '/images/profiles/profile-consent-alert.svg',
    icon: 'info',
    tone: 'danger',
  },
  withdrawn: {
    label: 'Đã rút đồng thuận',
    asset: '/images/profiles/profile-consent-alert.svg',
    icon: 'info',
    tone: 'danger',
  },
};

type Props = {
  title: string;
  displayName: string;
  birthYear: number | null;
  consentStatus: HealthProfile['consentStatus'];
  subtitle?: string | undefined;
  consentIcon?: 'asset' | 'inline';
  actions?: ReactNode;
  summaryStrip?: ReactNode;
  footer?: ReactNode;
};

// Thẻ định danh đầu trang hồ sơ 2 phần liền mạch theo mockup Page C.
export function ProfileIdentityHero({
  title,
  displayName,
  birthYear,
  consentStatus,
  subtitle,
  consentIcon = 'inline',
  actions,
  summaryStrip,
  footer,
}: Props) {
  const age = birthYear === null ? null : currentVietnamYear() - birthYear;
  const pill = CONSENT_PILL[consentStatus];
  const ageMeta = age === null ? 'Chưa có năm sinh' : `${age} tuổi · Năm sinh ${birthYear}`;
  return (
    <header className="profile-bento-card overflow-hidden">
      <div className="flex flex-col gap-4 p-[18px] sm:px-7 sm:py-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-center gap-4">
            <span className="profile-detail-avatar" aria-hidden="true">
              <ProfileAgeAvatar displayName={displayName} birthYear={birthYear} size={62} eager />
              {consentStatus === 'confirmed' && (
                <span className="profile-ceramic-badge">
                  {consentIcon === 'asset' ? (
                    <img src={pill.asset} alt="" width={14} height={14} loading="lazy" />
                  ) : (
                    <AdminIcon name="verified_user" size={15} />
                  )}
                </span>
              )}
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="auth-heading break-words text-[22px] leading-tight font-bold tracking-tight text-text-primary sm:text-[28px]">
                  {title}
                </h1>
                <span className={`profile-consent-pill profile-consent-pill-${pill.tone}`}>
                  {consentIcon === 'asset' ? (
                    <img
                      src={pill.asset}
                      alt=""
                      width={15}
                      height={15}
                      loading="lazy"
                      aria-hidden="true"
                      className="shrink-0"
                    />
                  ) : (
                    <AdminIcon name={pill.icon} size={15} />
                  )}
                  {pill.label}
                </span>
              </div>
              <p className="break-words text-body text-text-secondary tabular-nums max-sm:text-caption">
                {subtitle ? `${subtitle} · ${ageMeta}` : ageMeta}
              </p>
            </div>
          </div>
          {actions && (
            <div className="flex flex-wrap items-center gap-2.5 max-sm:w-full sm:shrink-0">{actions}</div>
          )}
        </div>
        {footer}
      </div>
      {summaryStrip}
    </header>
  );
}
