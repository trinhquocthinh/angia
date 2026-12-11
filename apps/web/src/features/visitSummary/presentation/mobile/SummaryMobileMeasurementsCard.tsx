import type { SummaryMeasurementRow } from '../../application/measurementRows';

// Thẻ "Số đo trong khoảng" (chỉ kết xuất khi showsVitals === true theo BR-049; giữ đơn vị gốc BR-020, trung tính BR-033).
export function SummaryMobileMeasurementsCard({ rows }: { rows: readonly SummaryMeasurementRow[] }) {
  return (
    <section className="profile-bento-card flex flex-col gap-3 p-5">
      <h2 className="auth-heading text-heading-2 font-semibold text-accent">Số đo trong khoảng</h2>
      {rows.length === 0 ? (
        <p className="text-caption text-text-secondary">Không có số đo đã duyệt trong khoảng này.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <li
              key={row.key}
              className="flex flex-col gap-1 rounded-2xl border border-border bg-bg p-3.5 tabular-nums"
            >
              <p className="text-caption font-medium text-text-secondary">
                {row.date}
                {row.time && ` · ${row.time}`}
              </p>
              {row.bloodPressure && (
                <p className="text-body break-words text-text-primary">
                  Huyết áp: <strong className="font-semibold">{row.bloodPressure} mmHg</strong>
                  {row.pulse && (
                    <>
                      {' · '}Mạch: <strong className="font-semibold">{row.pulse} lần/phút</strong>
                    </>
                  )}
                </p>
              )}
              {row.glucose && (
                <p className="text-body break-words text-text-primary">
                  Đường huyết: <strong className="font-semibold">{row.glucose}</strong>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
