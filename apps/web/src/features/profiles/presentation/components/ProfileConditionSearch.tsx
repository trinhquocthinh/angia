import { Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import { useCurrentMedications } from '@src/features/medications/application/useCurrentMedications';
import { createMedicationCatalogRepository } from '@src/features/medications/infrastructure/createMedicationCatalogRepository';
import { usePainIssues } from '@src/features/painJournal/application/usePainIssues';
import { createPainJournalApi } from '@src/features/painJournal/infrastructure/painJournalApi';
import { usePrescriptionChain } from '@src/features/prescriptions/application/usePrescriptionChain';
import { createPrescriptionRepository } from '@src/features/prescriptions/infrastructure/createPrescriptionRepository';
import type { ProfileListItem, ProfileSession } from '../../application/ports';
import {
  extractRecentDiagnoses,
  searchProfileConditions,
  type ProfileConditionMatch,
} from '../../application/searchProfileConditions';

const prescriptionRepository = createPrescriptionRepository();
const medicationRepository = createMedicationCatalogRepository();
const painApi = createPainJournalApi();

function ConditionMatchLink({ match, profileId }: { match: ProfileConditionMatch; profileId: string }) {
  const className =
    'flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-border/45 bg-bg px-4 py-2.5 transition-colors hover:border-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-semibold text-text-primary">{match.title}</span>
        <span className="block truncate text-caption text-text-secondary">{match.subtitle}</span>
      </span>
      <span className="shrink-0 rounded-full bg-surface-container px-2.5 py-1 text-caption font-semibold text-accent">
        {match.badge}
      </span>
    </>
  );
  if (match.kind === 'prescription')
    return (
      <Link
        to="/profiles/$profileId/prescriptions/$prescriptionId"
        params={{ profileId, prescriptionId: match.id }}
        className={className}
      >
        {body}
      </Link>
    );
  if (match.kind === 'pain')
    return (
      <Link
        to="/profiles/$profileId/pain/$issueId"
        params={{ profileId, issueId: match.id }}
        className={className}
      >
        {body}
      </Link>
    );
  return (
    <Link to="/profiles/$profileId/medications" params={{ profileId }} className={className}>
      {body}
    </Link>
  );
}

function ConditionSearchResults({
  query,
  loading,
  matches,
  profileId,
}: {
  query: string;
  loading: boolean;
  matches: ProfileConditionMatch[];
  profileId: string;
}) {
  if (!query.trim()) return null;
  if (loading && matches.length === 0) {
    return (
      <p role="status" className="text-caption text-text-secondary">
        Đang tìm trong hồ sơ…
      </p>
    );
  }
  if (matches.length === 0) {
    return (
      <p role="status" className="rounded-2xl bg-bg px-4 py-3 text-caption text-text-secondary">
        Không thấy bản ghi nào khớp với “{query.trim()}” trong hồ sơ này.
      </p>
    );
  }
  return (
    <ul aria-label="Kết quả tìm bệnh trong hồ sơ" className="flex flex-col gap-2">
      {matches.map((match) => (
        <li key={`${match.kind}:${match.id}`}>
          <ConditionMatchLink match={match} profileId={profileId} />
        </li>
      ))}
    </ul>
  );
}

function RecentDiagnosisChips({
  diagnoses,
  onSelect,
}: {
  diagnoses: readonly string[];
  onSelect: (label: string) => void;
}) {
  if (diagnoses.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Chẩn đoán đã ghi trong hồ sơ">
      <span className="text-caption text-text-secondary">Ghi nhận gần đây:</span>
      {diagnoses.map((label) => (
        <button
          key={label}
          type="button"
          onClick={() => onSelect(label)}
          className="inline-flex min-h-9 cursor-pointer items-center rounded-full border border-border/50 bg-accent-soft/75 px-3 py-1 text-caption font-semibold text-accent transition-colors hover:bg-accent hover:text-on-accent"
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function ConditionSearchInput({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  return (
    <div className="relative flex items-center">
      <span className="pointer-events-none absolute left-3.5 text-text-secondary" aria-hidden="true">
        <AdminIcon name="search" size={18} />
      </span>
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label="Tìm bệnh, chẩn đoán, tên thuốc hoặc vùng đau trong hồ sơ"
        placeholder="Nhập tên bệnh, chẩn đoán, thuốc hoặc vùng đau…"
        className="min-h-12 w-full rounded-2xl border border-border/55 bg-bg py-2.5 pr-11 pl-10 text-body text-text-primary placeholder:text-text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Xóa từ khóa tìm bệnh"
          className="absolute right-2 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-text-secondary hover:bg-surface-container hover:text-text-primary"
        >
          <AdminIcon name="close" size={18} />
        </button>
      )}
    </div>
  );
}

// Tìm kiếm chẩn đoán, bệnh đã ghi trên đơn thuốc, thuốc đang dùng và sổ đau ngay trên trang hồ sơ.
export function ProfileConditionSearch({
  profile,
  session,
}: {
  profile: ProfileListItem;
  session: ProfileSession;
}) {
  const [query, setQuery] = useState('');
  const prescriptions = usePrescriptionChain(prescriptionRepository, session, profile);
  const medications = useCurrentMedications(medicationRepository, session, profile);
  const painIssues = usePainIssues(painApi, session, profile, 'main', 'all');
  const prescriptionItems = useMemo(() => prescriptions.data ?? [], [prescriptions.data]);
  const medicationItems = useMemo(() => medications.data?.courses ?? [], [medications.data]);
  const painItems = useMemo(() => painIssues.data?.issues ?? [], [painIssues.data]);
  const recentDiagnoses = useMemo(() => extractRecentDiagnoses(prescriptionItems), [prescriptionItems]);
  const matches = useMemo(
    () =>
      searchProfileConditions(query, {
        prescriptions: prescriptionItems,
        medications: medicationItems,
        painIssues: painItems,
      }),
    [query, prescriptionItems, medicationItems, painItems],
  );
  const loading = prescriptions.isPending || medications.isPending || painIssues.isPending;

  return (
    <section
      aria-labelledby="profile-condition-search-title"
      className="profile-bento-card flex flex-col gap-3 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="profile-condition-search-title"
          className="auth-heading flex items-center gap-2 text-heading-3 font-semibold text-accent"
        >
          <AdminIcon name="search" size={20} />
          Tìm bệnh trong hồ sơ
        </h2>
        <span className="text-caption text-text-secondary">Chẩn đoán · Thuốc · Sổ đau</span>
      </div>
      <ConditionSearchInput value={query} onChange={setQuery} />
      {!query.trim() && <RecentDiagnosisChips diagnoses={recentDiagnoses} onSelect={setQuery} />}
      <ConditionSearchResults query={query} loading={loading} matches={matches} profileId={profile.id} />
    </section>
  );
}
