import { revealStyle } from '@src/shared/ui/revealStyle';
import { ProfilesEmpty } from './ProfilesEmpty';
import { ProfilesSkeleton } from './ProfilesSkeleton';
import { AddProfileTile } from './AddProfileTile';
import type { ProfileListItem } from '../../application/ports';
import { ProfileCard } from './ProfileCard';

type ProfilesContentProps = {
  profiles: ProfileListItem[];
  loading: boolean;
  error: boolean;
  retry: () => void;
  onConsent: (profile: ProfileListItem) => void;
  onLink: (profile: ProfileListItem) => void;
  onDelete: (profile: ProfileListItem) => void;
  ownProfileId?: string | null;
  onWithdraw?: () => void;
};

export function ProfilesContent(props: ProfilesContentProps) {
  const { profiles, loading, error, retry, onConsent, onLink, onDelete, ownProfileId, onWithdraw } = props;
  if (loading) return <ProfilesSkeleton />;
  if (error)
    return (
      <div role="alert" className="profile-bento-card p-8">
        <p>Không thể tải hồ sơ gia đình.</p>
        <button
          type="button"
          className="mt-4 inline-flex min-h-btn cursor-pointer items-center justify-center rounded-2xl bg-accent px-5 py-3 text-button-primary font-semibold text-on-accent focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus"
          onClick={retry}
        >
          Thử lại
        </button>
      </div>
    );
  if (!profiles.length) return <ProfilesEmpty />;
  return (
    <section aria-label="Danh sách hồ sơ" className="flex flex-col gap-5 py-1">
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex items-baseline gap-3">
          <h2 className="auth-heading text-heading-2 font-semibold text-text-primary">Thành viên gia đình</h2>
          <span className="text-caption font-medium text-text-secondary">{profiles.length} hồ sơ</span>
        </div>
        <span className="hidden items-center gap-1.5 text-caption font-medium text-text-secondary sm:inline-flex">
          <img
            src="/images/profiles/profile-shield-check.svg"
            alt=""
            width={17}
            height={17}
            aria-hidden="true"
          />
          Riêng tư theo từng gia đình
        </span>
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4">
        {profiles.map((profile, index) => (
          <div key={profile.id} className="angia-enter grid" style={revealStyle(index)}>
            <ProfileCard
              profile={profile}
              isOwn={profile.id === ownProfileId}
              onConsent={onConsent}
              onLink={onLink}
              onDelete={onDelete}
              onWithdraw={profile.id === ownProfileId ? onWithdraw : undefined}
            />
          </div>
        ))}
        <div className="angia-enter grid" style={revealStyle(profiles.length)}>
          <AddProfileTile />
        </div>
      </div>
    </section>
  );
}
