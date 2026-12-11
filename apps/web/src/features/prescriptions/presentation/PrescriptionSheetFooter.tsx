import type { Prescription } from '@angia/contracts';
import { documentImageUrl } from '@src/features/documents/infrastructure/createReviewRepository';

type Props = {
  prescription: Prescription;
  onReuse?: ((prescription: Prescription) => void) | undefined;
};

// Chân sheet cho vai trò main: link ảnh gốc (khi có chứng từ) và nút Dùng lại đơn này.
export function PrescriptionSheetFooter({ prescription, onReuse }: Props) {
  if (!prescription.sourceDocumentId && !onReuse) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-border bg-bg px-6 py-4">
      {prescription.sourceDocumentId && (
        <a
          href={documentImageUrl(prescription.sourceDocumentId)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-btn flex-1 items-center justify-center rounded-2xl border border-border bg-surface px-4 text-center text-button-secondary font-semibold text-text-primary transition-colors hover:bg-accent-soft hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Xem ảnh đơn gốc
        </a>
      )}
      {onReuse && (
        <button
          type="button"
          onClick={() => onReuse(prescription)}
          className="inline-flex min-h-btn flex-1 cursor-pointer items-center justify-center rounded-2xl bg-accent px-4 text-center text-button-secondary font-semibold text-on-accent shadow-stitch-sm transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Dùng lại đơn này
        </button>
      )}
    </div>
  );
}
