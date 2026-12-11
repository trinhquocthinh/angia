import { createPortal } from 'react-dom';
import type { VisitSummary } from '@angia/contracts';
import { SummarySheet } from './SummarySheet';

// Bản sao khổ A4 chỉ dùng cho lệnh in (@media print); ẩn với trình đọc màn hình để không đọc trùng (TC-859).
export function SummaryPrintPortal({ summary, inline = false }: { summary: VisitSummary; inline?: boolean }) {
  const content = (
    <div className="summary-print-root" aria-hidden="true">
      <SummarySheet summary={summary} />
    </div>
  );
  if (inline) return content;
  if (typeof document === 'undefined') return null;
  return createPortal(content, document.body);
}
