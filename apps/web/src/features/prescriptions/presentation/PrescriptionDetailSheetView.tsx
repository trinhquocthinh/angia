import type { Prescription } from '@angia/contracts';
import { formatDay } from '@src/features/measurements/application/formatMeasurement';
import { SidePanel } from '@src/shared/ui/SidePanel';
import { PrescriptionLoadState } from './PrescriptionLoadState';
import { PrescriptionSheetFooter } from './PrescriptionSheetFooter';
import { PrescriptionSheetItems } from './PrescriptionSheetItems';
import { PrescriptionSheetSummary } from './PrescriptionSheetSummary';

type SheetPrescription = Omit<Prescription, 'sourceDocumentId'> & {
  sourceDocumentId?: string | null;
};

type Props = {
  prescription: SheetPrescription | undefined;
  loading: boolean;
  error: unknown;
  readOnly: boolean;
  onRetry: () => void;
  onClose: () => void;
  onReuse?: ((prescription: Prescription) => void) | undefined;
};

// Sheet chi tiết đơn thuốc dùng chung cho main và member (Stitch 446ffb55, SPEC-018, SPEC-042).
export function PrescriptionDetailSheetView({
  prescription,
  loading,
  error,
  readOnly,
  onRetry,
  onClose,
  onReuse,
}: Props) {
  const title = prescription ? `Đơn thuốc ngày ${formatDay(prescription.issuedDate)}` : 'Chi tiết đơn thuốc';
  const subtitle = prescription
    ? `${prescription.items.length} thuốc trong đơn đã lưu.`
    : 'Đang tải nội dung đơn thuốc.';
  const fullPrescription: Prescription | null =
    !readOnly && prescription
      ? { ...prescription, sourceDocumentId: prescription.sourceDocumentId ?? null }
      : null;

  return (
    <SidePanel
      titleId="prescription-detail-sheet-title"
      title={title}
      subtitle={subtitle}
      closeLabel="Đóng chi tiết đơn thuốc"
      pending={false}
      onClose={onClose}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-5 px-6 py-5">
        {prescription && !loading ? (
          <>
            <PrescriptionSheetSummary
              diagnosis={prescription.diagnosis}
              facility={prescription.facility}
              revisitDate={prescription.revisitDate}
            />
            <PrescriptionSheetItems items={prescription.items} />
          </>
        ) : (
          <PrescriptionLoadState error={error} retry={onRetry} />
        )}
      </div>
      {fullPrescription && <PrescriptionSheetFooter prescription={fullPrescription} onReuse={onReuse} />}
    </SidePanel>
  );
}
