import { MyConsentSection } from './components/MyConsentSection';
import { createMyConsentRepository } from '../infrastructure/createMyConsentRepository';
import { RecipientNotice } from './components/RecipientNotice';
import { SelfProfileEntry } from './components/SelfProfileEntry';
import { useProfileSessionRecovery } from '../application/useProfileSessionRecovery';
import { useState } from 'react';
import { useReviewQueue } from '@src/features/documents/application/useReviewWorkspace';
import { createReviewRepository } from '@src/features/documents/infrastructure/createReviewRepository';
import { OnboardingChecklist } from '@src/features/guide/presentation/checklist/OnboardingChecklist';
import { useCurrentSession } from '@src/features/auth/application/useCurrentSession';
import { fetchCurrentSession } from '@src/features/auth/infrastructure/fetchCurrentSession';
import { useProfilesWorkspace } from '../application/useProfilesWorkspace';
import type { ProfileListItem } from '../application/ports';
import { createProfilesRepository } from '../infrastructure/createProfilesRepository';
import { ProfileFrame } from './components/ProfileFrame';
import { ProfilesContent } from './components/ProfilesContent';
import { ProfileDialogs } from './components/ProfileDialogs';
import { HomeHeading } from './components/HomeHeading';
import { PendingReviewBanner } from './components/PendingReviewBanner';
import { ProfileSearch } from './components/ProfileSearch';
import { HomeFamilyUsageSection } from './components/HomeFamilyUsageSection';
import './profiles.css';
const repository = createProfilesRepository();
const consentRepository = createMyConsentRepository();
const reviewRepository = createReviewRepository();
const sumPending = (pages: { items: unknown[] }[] | undefined) =>
  pages?.reduce((sum, page) => sum + page.items.length, 0);

type DialogState = { kind: 'consent' | 'link' | 'delete'; profile: ProfileListItem } | null;

function renderHomeBody(
  main: boolean,
  profiles: ProfileListItem[],
  workspace: ReturnType<typeof useProfilesWorkspace>,
  session: NonNullable<ReturnType<typeof useCurrentSession>['data']>,
  setDialog: (next: DialogState) => void,
  setWithdrawing: (open: boolean) => void,
) {
  if (!main) return session.account.healthProfileId ? <SelfProfileEntry /> : <RecipientNotice />;
  return (
    <ProfilesContent
      profiles={profiles}
      loading={workspace.profiles.isPending}
      error={workspace.profiles.isError}
      retry={() => void workspace.profiles.refetch()}
      onConsent={(profile) => setDialog({ kind: 'consent', profile })}
      onLink={(profile) => setDialog({ kind: 'link', profile })}
      onDelete={(profile) => setDialog({ kind: 'delete', profile })}
      ownProfileId={session.account.healthProfileId}
      onWithdraw={() => setWithdrawing(true)}
    />
  );
}

export function HomePage() {
  const session = useCurrentSession(fetchCurrentSession);
  const workspace = useProfilesWorkspace(repository, session.data);
  const queue = useReviewQueue(reviewRepository, session.data);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  useProfileSessionRecovery(workspace.profiles.error ?? workspace.accounts.error ?? workspace.create.error);
  if (!session.data) return null;
  const profiles = workspace.profiles.data ?? [];
  const main = session.data.role === 'main';
  const subtitle =
    main && workspace.profiles.isSuccess ? `${profiles.length} hồ sơ thành viên` : 'Sổ tay chăm sóc gia đình';
  const close = () => setDialog(null);
  return (
    <ProfileFrame session={session.data} profiles={main ? profiles : []} logout={workspace.logout}>
      <div className="profile-home-shell flex flex-col gap-6 pb-8">
        {main && <ProfileSearch profiles={profiles} className="lg:hidden" />}
        <HomeHeading
          familyName={session.data.family?.name}
          subtitle={subtitle}
          canCreate={main}
          showToday={session.data.hasMedicationData !== false}
        />
        {main && workspace.profiles.isSuccess && (
          <OnboardingChecklist
            session={session.data}
            profiles={profiles}
            onLinkProfile={(profile) => setDialog({ kind: 'link', profile })}
          />
        )}
        {main && <PendingReviewBanner count={sumPending(queue.data?.pages)} />}
        <MyConsentSection
          repository={consentRepository}
          session={session.data}
          open={withdrawing}
          setOpen={setWithdrawing}
          showCard
        />
        {renderHomeBody(main, profiles, workspace, session.data, setDialog, setWithdrawing)}
        {main && <HomeFamilyUsageSection session={session.data} />}
      </div>
      {main && (
        <ProfileDialogs
          session={session.data}
          repository={repository}
          profiles={profiles}
          consent={dialog?.kind === 'consent' ? dialog.profile : null}
          linking={dialog?.kind === 'link' ? dialog.profile : null}
          deleting={dialog?.kind === 'delete' ? dialog.profile : null}
          closeConsent={close}
          closeLink={close}
          closeDelete={close}
        />
      )}
    </ProfileFrame>
  );
}
