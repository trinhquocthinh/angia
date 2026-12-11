import { Link } from '@tanstack/react-router';
import type { Prescription, PrescriptionDetail, PrescriptionListItem } from '@angia/contracts';
import { formatDay } from '@src/features/measurements/application/formatMeasurement';
import { documentImageUrl } from '@src/features/documents/infrastructure/createReviewRepository';
import { PrescriptionItems } from './PrescriptionItems';
import { PrescriptionComparison } from './PrescriptionComparison';
import { PrescriptionNavigation } from './PrescriptionNavigation';

function PrescriptionHeroActions({
  sourceDocumentId,
  onReuse,
}: {
  sourceDocumentId: string | null;
  onReuse?: (() => void) | undefined;
}) {
  if (!onReuse && !sourceDocumentId) return null;
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {onReuse && (
        <button
          type="button"
          onClick={onReuse}
          className="inline-flex min-h-btn shrink-0 cursor-pointer items-center justify-center rounded-2xl bg-accent px-5 text-button-secondary font-semibold text-on-accent shadow-stitch-sm transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Dùng lại đơn này
        </button>
      )}
      {sourceDocumentId && (
        <a
          href={documentImageUrl(sourceDocumentId)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-btn shrink-0 items-center justify-center rounded-2xl border border-border bg-accent-soft px-5 text-button-secondary font-semibold text-accent transition-colors hover:bg-choice-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Xem ảnh giấy tờ (mở tab mới)
        </a>
      )}
    </div>
  );
}

function PrescriptionHeroCard({
  prescription,
  onReuse,
}: {
  prescription: Prescription;
  onReuse?: (() => void) | undefined;
}) {
  return (
    <section className="profile-bento-card flex min-w-0 flex-col gap-4 p-5 break-words sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="auth-heading text-heading-2 font-semibold text-accent">
            Đơn ngày {formatDay(prescription.issuedDate)}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-caption">
            <span className="rounded-full bg-secondary-container px-3 py-0.5 font-semibold text-on-secondary-container">
              {prescription.sourceDocumentId ? 'Từ giấy tờ' : 'Nhập tay'}
            </span>
            {prescription.revisitDate && (
              <span className="rounded-full bg-accent-soft px-3 py-0.5 font-semibold text-accent tabular-nums">
                Ngày hẹn: {formatDay(prescription.revisitDate)}
              </span>
            )}
          </div>
        </div>
        <PrescriptionHeroActions sourceDocumentId={prescription.sourceDocumentId} onReuse={onReuse} />
      </div>
      {(prescription.facility || prescription.diagnosis) && (
        <div className="flex flex-col gap-1.5 rounded-2xl border border-border bg-bg p-4 text-body">
          {prescription.facility && <p>Nơi khám: {prescription.facility}</p>}
          {prescription.diagnosis && (
            <p className="whitespace-pre-wrap text-text-secondary">
              Chẩn đoán ghi trên đơn: {prescription.diagnosis}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function PrescriptionChainStrip({
  profileId,
  currentId,
  chain,
}: {
  profileId: string;
  currentId: string;
  chain: PrescriptionListItem[];
}) {
  if (chain.length < 2) return null;
  return (
    <nav
      aria-label="Chọn nhanh trong lịch sử đơn"
      className="profile-bento-card flex flex-wrap items-center gap-2.5 p-4 sm:px-5"
    >
      <span className="text-caption font-semibold text-text-secondary">Lịch sử đơn:</span>
      {chain.map((entry) => {
        const current = entry.id === currentId;
        return (
          <Link
            key={entry.id}
            to="/profiles/$profileId/prescriptions/$prescriptionId"
            params={{ profileId, prescriptionId: entry.id }}
            aria-current={current ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center rounded-2xl px-3.5 text-caption font-semibold tabular-nums transition-colors ${
              current
                ? 'bg-accent text-on-accent shadow-stitch-sm'
                : 'border border-border bg-bg text-text-primary hover:bg-accent-soft hover:text-accent'
            }`}
          >
            {formatDay(entry.issuedDate)} ({entry.itemCount})
          </Link>
        );
      })}
    </nav>
  );
}

export function PrescriptionDetailView({
  data,
  previousDate,
  chain = [],
  onReuse,
}: {
  data: PrescriptionDetail;
  previousDate: string | null;
  chain?: PrescriptionListItem[];
  onReuse?: (() => void) | undefined;
}) {
  const { prescription, previousId, nextId } = data;
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <PrescriptionNavigation
        profileId={prescription.healthProfileId}
        previousId={previousId}
        nextId={nextId}
      />
      <PrescriptionHeroCard prescription={prescription} onReuse={onReuse} />
      <PrescriptionComparison
        diff={data.diff}
        previousDate={previousDate}
        currentDate={prescription.issuedDate}
      />
      <section className="profile-bento-card min-w-0 p-5 break-words sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <h3 className="auth-heading text-heading-2 font-semibold text-accent">
            Nội dung trên đơn · {prescription.items.length} dòng thuốc
          </h3>
        </div>
        <PrescriptionItems items={prescription.items} />
      </section>
      <PrescriptionChainStrip
        profileId={prescription.healthProfileId}
        currentId={prescription.id}
        chain={chain}
      />
    </div>
  );
}
