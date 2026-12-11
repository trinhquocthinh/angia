import type { VisitSummary } from '@angia/contracts';
import { SummaryPrintPortal } from './SummaryPrintPortal';
import { SummarySheet } from './SummarySheet';
import { useFitScale } from './useFitScale';

const A4_WIDTH = 794;

// Xem trước đúng tỷ lệ A4 (Design Web §6) và bản sao để in: giữ mặc định withPrintPortal=true
// cho caller dùng trực tiếp (themeHarness), còn VisitSummaryPage tự gắn SummaryPrintPortal 1 lần.
export function SummaryPreview({
  summary,
  withPrintPortal = true,
}: {
  summary: VisitSummary;
  withPrintPortal?: boolean;
}) {
  const { frame, page, scale, height } = useFitScale(A4_WIDTH);
  return (
    <>
      <div className="rounded-3xl border border-border bg-surface-container/60 p-3 sm:p-6">
        <div ref={frame} className="flex items-start justify-center overflow-hidden" style={{ height }}>
          <div
            ref={page}
            className="shrink-0"
            style={{ width: A4_WIDTH, transform: `scale(${scale})`, transformOrigin: 'top center' }}
          >
            <SummarySheet summary={summary} />
          </div>
        </div>
      </div>
      {withPrintPortal && <SummaryPrintPortal summary={summary} />}
    </>
  );
}
