import type { VisitSummary } from '@angia/contracts';
import { formatDay } from '@src/features/measurements/application/formatMeasurement';

// Thẻ đầu tóm tắt đọc trên điện thoại (Stitch b04d1690, SPEC-024): thông tin hồ sơ, khoảng tổng hợp và ngày tạo.
export function SummaryMobileHeaderCard({ summary, created }: { summary: VisitSummary; created: string }) {
  const { displayName, birthYear } = summary.profile;
  const age = birthYear === null ? null : Number(created.slice(0, 4)) - birthYear;
  return (
    <section className="profile-bento-card flex flex-col gap-3 p-5" aria-label="Thông tin hồ sơ tóm tắt">
      <p className="text-caption font-semibold text-accent">AN GEN · Tóm tắt sức khỏe</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="auth-heading text-heading-2 font-semibold break-words text-text-primary">
          {displayName}
        </h2>
        {age !== null && (
          <span className="inline-flex shrink-0 items-center rounded-full border border-border bg-bg px-3 py-1 text-caption font-semibold tabular-nums text-text-primary">
            {age} tuổi
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1 border-t border-border pt-3 text-caption text-text-secondary tabular-nums">
        <p>
          Khoảng tổng hợp:{' '}
          <strong className="font-semibold text-text-primary">
            {formatDay(summary.from)} – {formatDay(summary.to)}
          </strong>
        </p>
        <p>
          Tạo ngày: <strong className="font-semibold text-text-primary">{formatDay(created)}</strong>
        </p>
      </div>
    </section>
  );
}
