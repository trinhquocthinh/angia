import { useState } from 'react';
import type { HealthProfile, ProfileSession } from '@src/features/profiles/application/ports';
import { ProfileSectionPage } from '@src/features/profiles/presentation/components/ProfileSectionPage';
import { hasSummaryData } from '../application/hasSummaryData';
import { summaryRange, type SummaryMonths } from '../application/summaryRange';
import { useVisitSummary } from '../application/useVisitSummary';
import { vietnamDate } from '../application/vietnamDate';
import { createVisitSummaryRepository } from '../infrastructure/createVisitSummaryRepository';
import { SummaryMobileReader } from './mobile/SummaryMobileReader';
import { defaultSummaryViewMode, type SummaryViewMode } from './SummaryModeToggle';
import { SummaryPreview } from './SummaryPreview';
import { SummaryPrintPortal } from './SummaryPrintPortal';
import { SummaryStates } from './SummaryStates';
import { SummaryToolbar } from './SummaryToolbar';
import './visit-summary.css';

const visitSummaryRepository = createVisitSummaryRepository();

// Màn "Tóm tắt tái khám" /profiles/:id/summary (E6-S1-T2, E37-S3-T4, SPEC-024): đọc thẻ dọc hoặc xem A4, in luôn ra A4.
export function VisitSummaryPage({ profileId }: { profileId: string }) {
  return (
    <ProfileSectionPage profileId={profileId}>
      {(profile, session) => <VisitSummaryContent profile={profile} session={session} />}
    </ProfileSectionPage>
  );
}

function VisitSummaryContent({ profile, session }: { profile: HealthProfile; session: ProfileSession }) {
  const [months, setMonths] = useState<SummaryMonths>(3);
  const [mode, setMode] = useState<SummaryViewMode>(defaultSummaryViewMode);
  const range = summaryRange(months, vietnamDate());
  const summary = useVisitSummary(visitSummaryRepository, session, profile, range);
  const ready = summary.data !== undefined && hasSummaryData(summary.data);
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <SummaryToolbar
        profileId={profile.id}
        displayName={profile.displayName}
        range={range}
        months={months}
        onMonthsChange={setMonths}
        canPrint={ready && !summary.isFetching}
        mode={mode}
        onModeChange={setMode}
      />
      {profile.consentStatus !== 'confirmed' ? (
        <p role="alert" className="profile-bento-card p-6 text-body text-text-primary">
          Hồ sơ chưa được đồng ý lưu dữ liệu.
        </p>
      ) : ready ? (
        <>
          {mode === 'mobile' ? (
            <SummaryMobileReader summary={summary.data!} />
          ) : (
            <SummaryPreview summary={summary.data!} withPrintPortal={false} />
          )}
          <SummaryPrintPortal summary={summary.data!} />
        </>
      ) : (
        <SummaryStates
          loading={summary.isPending}
          error={summary.isError}
          retry={() => void summary.refetch()}
        />
      )}
    </div>
  );
}
