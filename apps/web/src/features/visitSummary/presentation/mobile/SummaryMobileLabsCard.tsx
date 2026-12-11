import type { SummaryLabRow } from '../../application/labRows';

// Thẻ "Xét nghiệm gần nhất" — nguyên văn phiếu, không tô màu hay gắn nhãn đánh giá (BR-022, BR-033).
export function SummaryMobileLabsCard({ rows }: { rows: readonly SummaryLabRow[] }) {
  return (
    <section className="profile-bento-card flex flex-col gap-3 p-5">
      <h2 className="auth-heading text-heading-2 font-semibold text-accent">Xét nghiệm gần nhất</h2>
      {rows.length === 0 ? (
        <p className="text-caption text-text-secondary">Không có kết quả xét nghiệm.</p>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {rows.map((row) => (
              <li
                key={row.id}
                className="flex flex-col gap-1.5 rounded-2xl border border-border bg-bg p-3.5 tabular-nums"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="min-w-0 flex-1 text-body font-semibold break-words text-text-primary">
                    {row.testName}
                  </p>
                  <span className="shrink-0 text-caption text-text-secondary">{row.date}</span>
                </div>
                <p className="text-caption break-words text-text-primary">
                  Kết quả: <strong className="font-semibold">{row.result}</strong> · Tham chiếu:{' '}
                  {row.referenceRange}
                </p>
              </li>
            ))}
          </ul>
          <p className="text-caption text-text-secondary">
            * Khoảng tham chiếu in trên phiếu của nơi xét nghiệm.
          </p>
        </>
      )}
    </section>
  );
}
