import { STATUS_LABEL } from '@src/features/adherence/application/periodText';
import type { SummaryAdherenceRow } from '../../application/adherenceRows';

// Thẻ "Giai đoạn dùng thuốc" — chỉ trạng thái trung tính và mốc ngày (SPEC-023, BR-033).
export function SummaryMobileAdherenceCard({ rows }: { rows: readonly SummaryAdherenceRow[] }) {
  return (
    <section className="profile-bento-card flex flex-col gap-3 p-5">
      <h2 className="auth-heading text-heading-2 font-semibold text-accent">Giai đoạn dùng thuốc</h2>
      {rows.length === 0 ? (
        <p className="text-caption text-text-secondary">Không có giai đoạn dùng thuốc trong khoảng này.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) =>
            row.periods.map((period) => {
              const label = STATUS_LABEL[period.status];
              const dates = period.text.startsWith(label)
                ? period.text.slice(label.length).trim()
                : period.text;
              return (
                <li
                  key={period.id}
                  className="flex flex-col gap-1.5 rounded-2xl border border-border bg-bg p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-[min(100%,11rem)] flex-1 text-body font-semibold break-words text-text-primary">
                      {row.name}
                    </p>
                    <span className="inline-flex shrink-0 items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-caption font-medium text-text-secondary">
                      {label}
                    </span>
                  </div>
                  <p className="text-caption break-words text-text-secondary tabular-nums">{dates}</p>
                </li>
              );
            }),
          )}
        </ul>
      )}
    </section>
  );
}
