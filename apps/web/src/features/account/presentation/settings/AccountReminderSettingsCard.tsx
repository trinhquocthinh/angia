import { lazy, Suspense } from 'react';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';

const LazyAccountReminderSettingsBody = lazy(() =>
  import('./AccountReminderSettingsBody').then((module) => ({
    default: module.AccountReminderSettingsBody,
  })),
);

type Props = {
  session: ProfileSession;
  profiles?: readonly ProfileListItem[];
  profilesLoading?: boolean;
  initialProfileId?: string | undefined;
};

// SPEC-081 / Stitch fd837cc910b9422191b2bc1508221079: đặt ngay dưới thẻ Cỡ chữ cho cả main và member.
export function AccountReminderSettingsCard({
  session,
  profiles = [],
  profilesLoading = false,
  initialProfileId,
}: Props) {
  if (!session.family) return null;
  const isMain = session.role === 'main';
  return (
    <section className="account-card" aria-labelledby="account-reminder-heading">
      <div className="mb-4">
        <h2 id="account-reminder-heading" className="account-card-title">
          Cài đặt giờ nhắc thuốc
        </h2>
        <p className="mt-1 text-caption text-text-secondary">
          {isMain
            ? 'Khung giờ mặc định cho 4 buổi trong ngày theo giờ Việt Nam. Bạn có thể chỉnh riêng cho từng hồ sơ.'
            : 'Khung giờ mặc định cho 4 buổi trong ngày theo giờ Việt Nam cho hồ sơ của bạn.'}
        </p>
      </div>
      <Suspense
        fallback={<p className="text-caption text-text-secondary">Đang tải cài đặt giờ nhắc thuốc…</p>}
      >
        <LazyAccountReminderSettingsBody
          key={initialProfileId ?? ''}
          session={session}
          profiles={profiles}
          profilesLoading={profilesLoading}
          initialProfileId={initialProfileId}
        />
      </Suspense>
    </section>
  );
}
