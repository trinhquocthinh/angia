import { Link } from '@tanstack/react-router';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import { ProfileAgeAvatar } from '@src/features/profiles/presentation/components/ProfileAgeAvatar';
import { useSelfProfile } from '@src/features/selfProfile/application/useSelfProfile';
import { selfProfileRepository } from '@src/features/selfProfile/presentation/selfProfileRepository';
import { Button } from '@src/shared/ui/button/Button';
import { TodayDoses } from './TodayDoses';

export function TodaySelf({ session }: { session: ProfileSession }) {
  const query = useSelfProfile(selfProfileRepository, session);
  if (query.isError)
    return (
      <div role="alert" className="today-status-card flex flex-col items-start gap-4">
        <p className="text-danger">Không thể tải hồ sơ của bạn.</p>
        <Button variant="secondary" onClick={() => void query.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  if (!query.data)
    return (
      <div className="today-status-card flex flex-col gap-3">
        <p role="status" className="text-text-secondary">
          Đang tải hồ sơ của bạn…
        </p>
        <div className="reminder-skeleton-bar w-1/2" aria-hidden="true" />
      </div>
    );
  if (query.data.id !== session.account.healthProfileId)
    return (
      <p role="alert" className="today-status-card text-danger">
        Tài khoản chưa liên kết hồ sơ sức khỏe.
      </p>
    );
  return (
    <section className="flex flex-col gap-4">
      <div className="today-profile-banner">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="reminder-ceramic-avatar reminder-ceramic-avatar-sm" aria-hidden="true">
            <ProfileAgeAvatar
              displayName={query.data.displayName}
              birthYear={query.data.birthYear}
              size={44}
            />
          </span>
          <div className="min-w-0">
            <p className="text-caption font-semibold text-text-secondary">Hồ sơ của bạn</p>
            <h2 className="auth-heading text-heading-2 font-semibold break-words text-text-primary">
              {query.data.displayName}
            </h2>
          </div>
        </div>
        {session.role === 'main' && (
          <Link
            to="/profiles/$profileId/reminders"
            params={{ profileId: query.data.id }}
            className="today-notice-link"
          >
            Cài đặt nhắc thuốc
          </Link>
        )}
      </div>
      <TodayDoses key={query.data.id} session={session} target={{ kind: 'self', profile: query.data }} />
    </section>
  );
}
