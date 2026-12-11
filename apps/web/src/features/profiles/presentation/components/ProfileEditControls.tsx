import { lazy, Suspense, useState } from 'react';
import type { HealthProfile, ProfileSession } from '../../application/ports';
import { createProfilesRepository } from '../../infrastructure/createProfilesRepository';
import { BirthYearReminder } from './BirthYearReminder';

const repository = createProfilesRepository();
// Hộp sửa hồ sơ (kèm chỉ số cơ thể) chỉ tải khi mở để giữ ngân sách 200 KB gói đầu (NFR-1).
const EditProfileDialog = lazy(() =>
  import('./EditProfileDialog').then((module) => ({ default: module.EditProfileDialog })),
);
const InvitationManagerDialog = lazy(() =>
  import('./InvitationManagerDialog').then((module) => ({ default: module.InvitationManagerDialog })),
);

const INVITE_BTN_CLASS =
  'inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-border bg-surface px-4 text-button-secondary font-bold text-accent transition-colors hover:bg-accent-soft max-sm:flex-1 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus';
const EDIT_BTN_CLASS =
  'inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-border bg-accent-soft px-4 text-button-secondary font-bold text-accent transition-colors hover:bg-choice-soft max-sm:flex-1 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus';

function ProfileControlDialogs({
  profile,
  session,
  opened,
  inviting,
  onCloseEdit,
  onCloseInvite,
}: {
  profile: HealthProfile;
  session: ProfileSession;
  opened: boolean;
  inviting: boolean;
  onCloseEdit: () => void;
  onCloseInvite: () => void;
}) {
  return (
    <>
      {opened && (
        <Suspense fallback={null}>
          <EditProfileDialog
            key={profile.id}
            profile={profile}
            repository={repository}
            session={session}
            onClose={onCloseEdit}
          />
        </Suspense>
      )}
      {inviting && (
        <Suspense fallback={null}>
          <InvitationManagerDialog
            key={profile.id}
            profile={profile}
            repository={repository}
            session={session}
            onClose={onCloseInvite}
          />
        </Suspense>
      )}
    </>
  );
}

export function ProfileEditControls({
  profile,
  session,
}: {
  profile: HealthProfile & { hasLinkedAccount?: boolean };
  session: ProfileSession;
}) {
  const [opened, setOpened] = useState(false);
  const [inviting, setInviting] = useState(false);
  if (
    session.role !== 'main' ||
    session.family?.id !== profile.familyId ||
    profile.consentStatus === 'withdrawn'
  ) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center gap-2.5 max-sm:flex-1">
      {profile.birthYear === null && <BirthYearReminder onEdit={() => setOpened(true)} />}
      {profile.hasLinkedAccount === false && (
        <button type="button" onClick={() => setInviting(true)} className={INVITE_BTN_CLASS}>
          <img
            src="/images/profiles/profile-link.svg"
            alt=""
            width={18}
            height={18}
            aria-hidden="true"
            className="shrink-0"
          />
          Mời dùng trên điện thoại riêng
        </button>
      )}
      <button type="button" onClick={() => setOpened(true)} className={EDIT_BTN_CLASS}>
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
      <ProfileControlDialogs
        profile={profile}
        session={session}
        opened={opened}
        inviting={inviting}
        onCloseEdit={() => setOpened(false)}
        onCloseInvite={() => setInviting(false)}
      />
    </div>
  );
}
