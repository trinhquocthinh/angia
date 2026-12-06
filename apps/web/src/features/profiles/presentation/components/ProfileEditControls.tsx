import { lazy, Suspense, useState } from 'react';
import type { HealthProfile, ProfileSession } from '../../application/ports';
import { createProfilesRepository } from '../../infrastructure/createProfilesRepository';
import { BirthYearReminder } from './BirthYearReminder';

const repository = createProfilesRepository();
// Hộp sửa hồ sơ (kèm chỉ số cơ thể) chỉ tải khi mở để giữ ngân sách 200 KB gói đầu (NFR-1).
const EditProfileDialog = lazy(() =>
  import('./EditProfileDialog').then((module) => ({ default: module.EditProfileDialog })),
);

export function ProfileEditControls({
  profile,
  session,
}: {
  profile: HealthProfile;
  session: ProfileSession;
}) {
  const [opened, setOpened] = useState(false);
  if (
    session.role !== 'main' ||
    session.family?.id !== profile.familyId ||
    profile.consentStatus === 'withdrawn'
  )
    return null;
  return (
    <div className="flex flex-wrap items-center gap-2.5 max-sm:flex-1">
      {profile.birthYear === null && <BirthYearReminder onEdit={() => setOpened(true)} />}
      <button
        type="button"
        onClick={() => setOpened(true)}
        className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-border/45 bg-accent-soft px-4 text-button-secondary font-bold text-accent transition-colors hover:bg-choice-soft max-sm:flex-1 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus"
      >
        <img
          src="/images/household/stitch/account-edit.svg"
          alt=""
          width={18}
          height={18}
          aria-hidden="true"
          className="shrink-0"
        />
        Sửa hồ sơ
      </button>
      {opened && (
        <Suspense fallback={null}>
          <EditProfileDialog
            key={profile.id}
            profile={profile}
            repository={repository}
            session={session}
            onClose={() => setOpened(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
