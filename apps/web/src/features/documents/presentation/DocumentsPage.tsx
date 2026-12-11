import { useState } from 'react';
import type { DocumentEntry } from '@angia/contracts';
import { ProfileHealthHeader } from '@src/features/measurements/presentation/components/ProfileHealthHeader';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { ProfileConditionSearch } from '@src/features/profiles/presentation/components/ProfileConditionSearch';
import { ProfileConsentStatus } from '@src/features/profiles/presentation/components/ProfileConsentStatus';
import { ProfileSectionPage } from '@src/features/profiles/presentation/components/ProfileSectionPage';
import type { EntryTypeFilter } from '../application/documentEntryPorts';
import { useDocumentEntries } from '../application/useDocumentEntries';
import { createReviewRepository } from '../infrastructure/createReviewRepository';
import { DeletedDocumentNotice } from './components/DeletedDocumentNotice';
import { createDocumentEntriesRepository } from '../infrastructure/createDocumentEntriesRepository';
import { DocumentEntryList } from './entries/DocumentEntryList';
import { DocumentEntryPanel } from './entries/DocumentEntryPanel';
import { DocumentTypeFilter } from './entries/DocumentTypeFilter';
import { ReusePrescriptionSheet } from './entries/ReusePrescriptionSheet';
import './documents-bento.css';

const reviewRepository = createReviewRepository();
const entriesRepository = createDocumentEntriesRepository();

// Tab "Hồ sơ & Giấy tờ khám" (E5-S4-T1): danh mục chứng từ + bản nhập tay (SPEC-028), Dùng lại đơn (SPEC-029).
export function DocumentsPage({ profileId }: { profileId: string }) {
  return (
    <ProfileSectionPage profileId={profileId}>
      {(profile, session) => <DocumentsContent profile={profile} session={session} />}
    </ProfileSectionPage>
  );
}

function DocumentsPanels({
  profileId,
  session,
  opened,
  reusing,
  onDeleted,
  onReuse,
  onCloseOpened,
  onCloseReuse,
}: {
  profileId: string;
  session: ProfileSession;
  opened: DocumentEntry | null;
  reusing: DocumentEntry | null;
  onDeleted: () => void;
  onReuse: (entry: DocumentEntry) => void;
  onCloseOpened: () => void;
  onCloseReuse: () => void;
}) {
  return (
    <>
      {opened && !reusing && (
        <DocumentEntryPanel
          entry={opened}
          deletion={{ repository: reviewRepository, session, profileId, onDeleted }}
          canReuse={session.role === 'main'}
          onReuse={() => onReuse(opened)}
          onClose={onCloseOpened}
        />
      )}
      {reusing?.records.prescription && (
        <ReusePrescriptionSheet
          key={reusing.records.prescription.id}
          prescription={reusing.records.prescription}
          session={session}
          repository={entriesRepository}
          onClose={onCloseReuse}
        />
      )}
    </>
  );
}

function DocumentsContent({ profile, session }: { profile: ProfileListItem; session: ProfileSession }) {
  const [deleted, setDeleted] = useState(false);
  const [type, setType] = useState<EntryTypeFilter | undefined>();
  const [opened, setOpened] = useState<DocumentEntry | null>(null);
  const [reusing, setReusing] = useState<DocumentEntry | null>(null);
  const entries = useDocumentEntries(entriesRepository, session, profile, type);
  return (
    <div className="flex flex-col gap-6">
      {deleted && <DeletedDocumentNotice />}
      <ProfileHealthHeader session={session} profile={profile} active="documents" />
      {profile.consentStatus !== 'confirmed' ? (
        <div role="alert" className="profile-bento-card p-5 sm:p-6">
          <ProfileConsentStatus profile={profile} />
        </div>
      ) : (
        <>
          {session.role === 'main' && <ProfileConditionSearch profile={profile} session={session} />}
          <DocumentTypeFilter value={type} onChange={setType} />
          <DocumentEntryList
            profileId={profile.id}
            type={type}
            items={entries.data?.pages.flatMap((page) => page.items)}
            loading={entries.isPending}
            error={entries.isError}
            retry={() => void entries.refetch()}
            hasMore={entries.hasNextPage}
            loadingMore={entries.isFetchingNextPage}
            loadMore={() => void entries.fetchNextPage()}
            onOpen={setOpened}
            onReuse={session.role === 'main' ? setReusing : undefined}
          />
        </>
      )}
      <DocumentsPanels
        profileId={profile.id}
        session={session}
        opened={opened}
        reusing={reusing}
        onDeleted={() => {
          setOpened(null);
          setDeleted(true);
        }}
        onReuse={setReusing}
        onCloseOpened={() => setOpened(null)}
        onCloseReuse={() => setReusing(null)}
      />
    </div>
  );
}
