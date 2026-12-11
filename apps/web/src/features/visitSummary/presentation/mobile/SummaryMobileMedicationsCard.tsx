import type { SummaryMedicationRow } from '../../application/medicationRows';

// Thẻ "Thuốc đang dùng" chế độ đọc điện thoại — tái dùng medicationRows từ ứng dụng (SPEC-018/SPEC-024).
export function SummaryMobileMedicationsCard({ rows }: { rows: readonly SummaryMedicationRow[] }) {
  return (
    <section className="profile-bento-card flex flex-col gap-3 p-5">
      <h2 className="auth-heading text-heading-2 font-semibold text-accent">Thuốc đang dùng</h2>
      {rows.length === 0 ? (
        <p className="text-caption text-text-secondary">Không có thuốc đang dùng tại ngày tạo.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-col gap-1.5 rounded-2xl border border-border bg-bg p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="min-w-[min(100%,11rem)] flex-1 text-body font-semibold break-words text-text-primary">
                  {row.name}
                </p>
                <span className="inline-flex shrink-0 items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-caption font-medium text-text-secondary">
                  {row.source}
                </span>
              </div>
              <p className="text-caption break-words text-text-secondary tabular-nums">
                {row.dose} · {row.duration}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
