import { Link } from '@tanstack/react-router';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import type { HealthProfile } from '@src/features/profiles/application/ports';
import { ProfileAgeAvatar } from '@src/features/profiles/presentation/components/ProfileAgeAvatar';
import { ModalDialog } from '@src/shared/ui/ModalDialog';
import { ModalHeader } from '@src/shared/ui/ModalHeader';

type Props = {
  profiles: HealthProfile[];
  readyCount: number;
  onChooseAndSubmit: (profileId: string) => void;
  onClose: () => void;
};

function QuickProfileOption({ profile, onPick }: { profile: HealthProfile; onPick: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onPick(profile.id)}
      className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border bg-bg px-4 py-3 text-left transition-colors hover:border-accent/45 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <span className="flex min-w-0 items-center gap-3">
        <span
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface"
          aria-hidden="true"
        >
          <ProfileAgeAvatar displayName={profile.displayName} birthYear={profile.birthYear} size={36} />
        </span>
        <span className="min-w-0">
          <strong className="block truncate text-body font-semibold text-text-primary">
            {profile.displayName}
          </strong>
          {profile.birthYear !== null && (
            <small className="block text-caption text-text-secondary">Năm sinh {profile.birthYear}</small>
          )}
        </span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1 text-caption font-semibold text-accent">
        Gửi ngay
        <AdminIcon name="arrow_forward" size={16} />
      </span>
    </button>
  );
}

// Mở ngay khi người dùng bấm gửi mà quên chọn "Của ai?" — chạm 1 lần để chọn hồ sơ và gửi luôn.
export function QuickProfilePickDialog({ profiles, readyCount, onChooseAndSubmit, onClose }: Props) {
  const confirmed = profiles.filter((profile) => profile.consentStatus === 'confirmed');
  const waiting = profiles.filter((profile) => profile.consentStatus !== 'confirmed');
  return (
    <ModalDialog labelledBy="quick-profile-pick-title" onCancel={onClose} pending={false} width="md">
      <ModalHeader
        titleId="quick-profile-pick-title"
        tone="accent"
        icon={<AdminIcon name="family_restroom" />}
        title="Chọn hồ sơ nhận ảnh"
        subtitle={`Chạm vào người thân để gửi ngay ${readyCount} ảnh đã sẵn sàng.`}
        closeLabel="Đóng"
        pending={false}
        onClose={onClose}
      />
      <div className="min-h-0 flex-auto overflow-y-auto overscroll-contain border-t border-border px-6 py-4 max-md:px-5">
        {confirmed.length > 0 ? (
          <ul className="flex flex-col gap-2.5">
            {confirmed.map((profile) => (
              <li key={profile.id}>
                <QuickProfileOption profile={profile} onPick={onChooseAndSubmit} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl bg-accent-soft/60 p-4 text-body text-text-primary">
            <p className="font-semibold text-accent">Chưa có hồ sơ nào đã xác nhận đồng ý.</p>
            <p className="mt-1 text-caption text-text-secondary">
              Hãy tạo hồ sơ hoặc xác nhận đồng ý ở{' '}
              <Link to="/" search={{ view: 'profiles' }} className="font-semibold text-accent underline">
                Hồ sơ gia đình
              </Link>{' '}
              trước khi gửi ảnh.
            </p>
          </div>
        )}
        {waiting.length > 0 && confirmed.length > 0 && (
          <p className="mt-3 text-caption text-text-secondary">
            {waiting.length} hồ sơ chưa xác nhận đồng ý đang ẩn; xác nhận ở{' '}
            <Link to="/" search={{ view: 'profiles' }} className="font-semibold text-accent underline">
              Hồ sơ gia đình
            </Link>
            .
          </p>
        )}
      </div>
    </ModalDialog>
  );
}
