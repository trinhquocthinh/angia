import type { MyConsentProfile } from '../../application/myConsentPorts';
import { formatWithdrawnAt } from '../../application/formatWithdrawnAt';

// Câu trung tính (người liên kết đọc, không phải người chăm sóc chính); confirmed/withdrawn có nhánh riêng.
const statusText: Record<Exclude<MyConsentProfile['consentStatus'], 'withdrawn' | 'confirmed'>, string> = {
  pending: 'Chưa có đồng thuận lưu thông tin sức khỏe cho hồ sơ này.',
  invited: 'Đang chờ phản hồi lời mời đồng thuận.',
  declined: 'Lời mời đồng thuận đã bị từ chối.',
};

const statusIcon = (status: MyConsentProfile['consentStatus']) =>
  status === 'confirmed'
    ? '/images/profiles/profile-shield-check.svg'
    : status === 'withdrawn' || status === 'declined'
      ? '/images/profiles/profile-consent-alert.svg'
      : '/images/profiles/profile-consent-wait.svg';

const describeConsent = ({ consentStatus, withdrawnAt }: MyConsentProfile) =>
  consentStatus === 'withdrawn'
    ? `Bạn đã rút đồng thuận lúc ${withdrawnAt ? formatWithdrawnAt(withdrawnAt) : ''}.`
    : consentStatus === 'confirmed'
      ? 'Đã đồng ý chia sẻ'
      : statusText[consentStatus];

// SPEC-036: thẻ đồng thuận gọn dạng Bento của tài khoản liên kết; chỉ trạng thái đã đồng thuận mới có nút rút.
export function MyConsentCard({
  profile,
  onWithdraw,
  onUnlink,
}: {
  profile: MyConsentProfile | null;
  onWithdraw: () => void;
  onUnlink: () => void;
}) {
  if (!profile) return null;
  const confirmed = profile.consentStatus === 'confirmed';
  return (
    <section
      className="profile-my-consent-bar flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:px-5"
      aria-labelledby="my-consent-title"
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <span className="profile-porcelain-tile h-12 w-12 rounded-2xl" aria-hidden="true">
          <img src={statusIcon(profile.consentStatus)} alt="" width={24} height={24} />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="my-consent-title" className="text-body font-semibold text-accent">
              Đồng thuận lưu thông tin sức khỏe
            </h2>
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-caption font-semibold text-accent break-words">
              {profile.displayName}
            </span>
          </div>
          <p className="mt-0.5 text-caption text-text-secondary">{describeConsent(profile)}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
        {confirmed && (
          <button
            type="button"
            className="inline-flex min-h-btn cursor-pointer items-center justify-center rounded-xl border border-border bg-surface px-4 text-button-secondary font-semibold text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus"
            onClick={onWithdraw}
          >
            Rút đồng thuận
          </button>
        )}
        <button
          type="button"
          className="inline-flex min-h-btn cursor-pointer items-center justify-center rounded-xl bg-surface-container px-4 text-button-secondary font-semibold text-text-secondary transition-colors hover:bg-accent-soft hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus"
          onClick={onUnlink}
        >
          Gỡ liên kết
        </button>
      </div>
    </section>
  );
}
