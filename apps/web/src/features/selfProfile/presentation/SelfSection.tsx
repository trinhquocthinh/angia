import { lazy, Suspense } from 'react';
import type { SelfProfile } from '@angia/contracts';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import { ProfileTabSkeleton } from '@src/features/profiles/presentation/components/ProfileTabSkeleton';
import type { SelfSectionKey } from '../application/selfSections';
import { useSelfQuery } from '../application/useSelfQuery';
import { selfProfileRepository as repository } from './selfProfileRepository';
import { SelfRevisits } from './SelfRevisits';
import { SelfToday } from './SelfToday';

// Chỉ tải biểu đồ và dòng thời gian khi mở tab tương ứng.
const SelfHealth = lazy(() => import('./SelfHealth').then((module) => ({ default: module.SelfHealth })));

const SelfTimeline = lazy(() =>
  import('./SelfTimeline').then((module) => ({ default: module.SelfTimeline })),
);

const LabSeriesList = lazy(() =>
  import('@src/features/labResults/presentation/LabSeriesList').then((module) => ({
    default: module.LabSeriesList,
  })),
);

const TemperatureWorkspace = lazy(() =>
  import('@src/features/temperatures/presentation/TemperatureWorkspace').then((module) => ({
    default: module.TemperatureWorkspace,
  })),
);

const SelfPainJournal = lazy(() =>
  import('./SelfPainJournal').then((module) => ({
    default: module.SelfPainJournal,
  })),
);

type Props = {
  session: ProfileSession;
  section: SelfSectionKey;
  profile: SelfProfile;
  issueId?: string | undefined;
};

export function SelfSection({ session, section, profile, issueId }: Props) {
  switch (section) {
    case 'today':
      return <SelfToday session={session} />;
    case 'revisits':
      return <SelfRevisits session={session} />;
    case 'timeline':
      return (
        <Suspense fallback={<ProfileTabSkeleton label="dòng thời gian" />}>
          <SelfTimeline session={session} />
        </Suspense>
      );
    case 'health':
      return (
        <Suspense fallback={<ProfileTabSkeleton label="chỉ số sức khỏe" />}>
          <SelfHealth session={session} />
        </Suspense>
      );
    case 'lab-results':
      return <SelfLabResults session={session} />;
    case 'pain':
      return (
        <Suspense fallback={<ProfileTabSkeleton label="sổ đau nhức" />}>
          <SelfPainJournal session={session} profile={profile} issueId={issueId} />
        </Suspense>
      );
    case 'temperatures':
      return (
        <Suspense fallback={<ProfileTabSkeleton label="nhiệt độ" />}>
          <TemperatureWorkspace
            key={session.account.healthProfileId}
            session={session}
            profileId={session.account.healthProfileId!}
            readOnly
          />
        </Suspense>
      );
  }
}

function SelfLabResults({ session }: { session: ProfileSession }) {
  const series = useSelfQuery(session, 'lab-results', (signal) => repository.labSeries(signal));
  return (
    <Suspense fallback={<ProfileTabSkeleton label="kết quả xét nghiệm" />}>
      <LabSeriesList
        data={series.data}
        loading={series.isPending}
        error={series.isError}
        retry={() => void series.refetch()}
        readOnly
      />
    </Suspense>
  );
}
