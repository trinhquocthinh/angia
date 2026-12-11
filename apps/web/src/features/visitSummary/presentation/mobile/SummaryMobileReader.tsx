import type { VisitSummary } from '@angia/contracts';
import { formatDay } from '@src/features/measurements/application/formatMeasurement';
import { adherenceRows } from '../../application/adherenceRows';
import { labRows } from '../../application/labRows';
import { measurementRows } from '../../application/measurementRows';
import { medicationRows } from '../../application/medicationRows';
import { vietnamDate } from '../../application/vietnamDate';
import { SummaryMobileAdherenceCard } from './SummaryMobileAdherenceCard';
import { SummaryMobileHeaderCard } from './SummaryMobileHeaderCard';
import { SummaryMobileLabsCard } from './SummaryMobileLabsCard';
import { SummaryMobileMeasurementsCard } from './SummaryMobileMeasurementsCard';
import { SummaryMobileMedicationsCard } from './SummaryMobileMedicationsCard';
import { SummaryMobilePainCard } from './SummaryMobilePainCard';

// Chế độ "Đọc trên điện thoại" (E37-S3-T4, Stitch b04d1690): thẻ dọc 1 cột tái dùng 100% logic *Rows.
export function SummaryMobileReader({ summary }: { summary: VisitSummary }) {
  const created = vietnamDate(new Date(summary.createdAt));
  return (
    <article
      className="flex flex-col gap-4"
      aria-label={`Bản đọc trên điện thoại — Tóm tắt đi khám ${summary.profile.displayName}`}
    >
      <SummaryMobileHeaderCard summary={summary} created={created} />
      <SummaryMobileMedicationsCard rows={medicationRows(summary.currentMedications, created)} />
      {summary.showsVitals && <SummaryMobileMeasurementsCard rows={measurementRows(summary.measurements)} />}
      <SummaryMobileLabsCard rows={labRows(summary.latestLabResults)} />
      <SummaryMobileAdherenceCard rows={adherenceRows(summary.adherencePeriods)} />
      <SummaryMobilePainCard issues={summary.painIssues} />
      <footer className="rounded-2xl border border-border bg-bg p-4 text-caption text-text-secondary">
        <p className="italic text-text-primary">{summary.disclaimer}</p>
        <p className="mt-1 tabular-nums">Tạo ngày {formatDay(created)}</p>
      </footer>
    </article>
  );
}
