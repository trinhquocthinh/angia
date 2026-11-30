import type { HealthProfile } from '../../application/ports';
import { formatWithdrawnAt } from '../../application/formatWithdrawnAt';

const labels = {
  pending: 'Chưa có xác nhận của người thân',
  invited: 'Đang chờ người thân xác nhận',
  declined: 'Lời mời đã bị từ chối',
  confirmed: 'Đã đồng ý chia sẻ',
  withdrawn: 'Người thân đã rút đồng thuận',
};

type Props = {
  profile: HealthProfile & {
    consentAction?: 'attestation' | 'self' | 'invitation' | null;
    consentConfirmedByName?: string | null;
  };
};

// Trạng thái đồng thuận dạng ô Bento gọn trong thẻ hồ sơ (Stitch 3D Bento v2.0).
export function ProfileConsentStatus({ profile }: Props) {
  const confirmed = profile.consentStatus === 'confirmed';
  const withdrawn = profile.consentStatus === 'withdrawn' || profile.consentStatus === 'declined';
  const icon = confirmed
    ? '/images/profiles/profile-shield-check.svg'
    : withdrawn
      ? '/images/profiles/profile-consent-alert.svg'
      : '/images/profiles/profile-consent-wait.svg';
  const toneClass = confirmed ? 'text-accent' : withdrawn ? 'text-danger' : 'text-warning';
  const metaParts = confirmed
    ? [
        profile.consentRespondentName
          ? `${profile.consentRespondentName}${profile.consentSource !== 'self' ? ' (chưa được xác minh)' : ''}`
          : null,
        profile.consentSource === 'main_attested'
          ? `Cam kết: ${profile.consentConfirmedByName ?? 'Không còn thông tin'}`
          : null,
        profile.consentConfirmedAt ? formatWithdrawnAt(profile.consentConfirmedAt) : null,
      ].filter(Boolean)
    : [];

  return (
    <div className="profile-card-well mt-4 flex flex-col gap-1.5 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 text-caption font-semibold ${toneClass}`}>
          <img
            src={icon}
            alt=""
            width={16}
            height={16}
            loading="lazy"
            aria-hidden="true"
            className="shrink-0"
          />
          {labels[profile.consentStatus]}
        </span>
        {confirmed && profile.consentBasis === 'guardian' && (
          <span className="rounded-md bg-surface-container px-2 py-0.5 text-caption font-medium text-text-secondary">
            Giám hộ
          </span>
        )}
      </div>
      {confirmed && metaParts.length > 0 && (
        <p className="break-words text-caption text-text-secondary">{metaParts.join(' · ')}</p>
      )}
      {!confirmed && (
        <p className="text-caption text-text-secondary">
          {profile.consentAction === 'invitation'
            ? 'Cần chủ hồ sơ tự gỡ liên kết trước.'
            : profile.consentSource === 'legacy_attestation'
              ? 'Xác nhận cũ cần được xác nhận lại.'
              : 'Chưa thể ghi dữ liệu khi chưa có đồng thuận.'}
        </p>
      )}
    </div>
  );
}
