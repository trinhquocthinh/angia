import { AdminIcon, type AdminIconName } from '@src/features/family/presentation/components/AdminIcon';
import type { HealthProfile } from '../../application/ports';

export const CONSENT_PILL: Record<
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

export function ProfileConsentPill({
  status,
  icon,
}: {
  status: HealthProfile['consentStatus'];
  icon: 'asset' | 'inline';
}) {
  const pill = CONSENT_PILL[status];
  return (
    <span className={`profile-consent-pill profile-consent-pill-${pill.tone}`}>
      {icon === 'asset' ? (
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
  );
}
