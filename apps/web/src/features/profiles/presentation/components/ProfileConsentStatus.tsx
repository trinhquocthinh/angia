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

// Tầng 3 trạng thái đồng thuận có vạch nhấn trái theo mockup Page C.
export function ProfileConsentStatus({ profile }: Props) {
  const confirmed = profile.consentStatus === 'confirmed';
  const withdrawn = profile.consentStatus === 'withdrawn' || profile.consentStatus === 'declined';
  const toneClass = confirmed ? 'text-accent' : withdrawn ? 'text-danger' : 'text-warning';
  const ledgerTone = confirmed
    ? 'profile-consent-ledger'
    : withdrawn
      ? 'profile-consent-ledger profile-consent-ledger-danger'
      : 'profile-consent-ledger profile-consent-ledger-warning';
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
    <div className={ledgerTone}>
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-1.5">
        <span className={`text-caption font-bold ${toneClass}`}>{labels[profile.consentStatus]}</span>
        {confirmed && profile.consentBasis === 'guardian' && (
          <span className="rounded-full border border-border/45 bg-surface px-2 py-0.5 text-caption font-semibold text-text-secondary">
            Giám hộ
          </span>
        )}
      </div>
      {confirmed && metaParts.length > 0 && (
        <p className="break-words text-caption text-text-secondary tabular-nums">{metaParts.join(' · ')}</p>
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
