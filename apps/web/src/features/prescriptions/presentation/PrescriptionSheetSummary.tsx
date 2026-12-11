import { formatDay } from '@src/features/measurements/application/formatMeasurement';

type Props = {
  diagnosis: string | null;
  facility: string | null;
  revisitDate: string | null;
};

// Thẻ tóm tắt đơn thuốc (Stitch 446ffb55): chỉ hiển thị trường có dữ liệu, trung tính (BR-033).
export function PrescriptionSheetSummary({ diagnosis, facility, revisitDate }: Props) {
  if (!diagnosis && !facility && !revisitDate) return null;
  return (
    <section
      aria-label="Thông tin đơn thuốc"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-bg p-4 break-words"
    >
      {diagnosis && (
        <div>
          <p className="text-caption font-medium text-text-secondary">Chẩn đoán</p>
          <p className="mt-0.5 text-body font-semibold whitespace-pre-wrap text-text-primary">{diagnosis}</p>
        </div>
      )}
      {(facility || revisitDate) && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {facility && (
            <div>
              <p className="text-caption font-medium text-text-secondary">Cơ sở khám</p>
              <p className="mt-0.5 text-caption font-semibold text-text-primary">{facility}</p>
            </div>
          )}
          {revisitDate && (
            <div>
              <p className="text-caption font-medium text-text-secondary">Hẹn tái khám</p>
              <p className="mt-0.5 text-caption font-semibold text-text-primary tabular-nums">
                {formatDay(revisitDate)}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
