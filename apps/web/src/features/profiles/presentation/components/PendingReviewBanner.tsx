import { Link } from '@tanstack/react-router';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';

// Băng thông báo giấy tờ chờ duyệt theo Stitch 3D Bento v2.0 (0bd0bc24): ô men sứ + huy hiệu đếm nổi.
export function PendingReviewBanner({ count }: { count: number | undefined }) {
  if (!count) return null;
  return (
    <section className="profile-review-banner flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center lg:p-6">
      <div className="flex min-w-0 items-center gap-4">
        <span className="profile-porcelain-tile" aria-hidden="true">
          <img src="/images/profiles/profile-docs-queue.svg" alt="" width={32} height={32} />
          <span className="absolute -top-1.5 -right-1.5 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-warning px-1.5 text-caption font-bold text-on-accent tabular-nums shadow-xs">
            {count}
          </span>
        </span>
        <div className="min-w-0">
          <div className="mb-0.5 flex flex-wrap items-center gap-2">
            <span className="text-caption font-semibold uppercase tracking-wider text-secondary">
              Hàng đợi y tế
            </span>
            <span className="rounded-full bg-secondary-container/70 px-2.5 py-0.5 text-caption font-semibold text-on-secondary-container">
              Mới cập nhật
            </span>
          </div>
          <p className="text-heading-2 font-semibold text-text-primary tabular-nums">
            {count} giấy tờ chờ duyệt
          </p>
          <p className="text-caption text-text-secondary">
            Xem xét thông tin trích xuất trước khi lưu vào sổ sức khỏe gia đình.
          </p>
        </div>
      </div>
      <Link
        to="/review"
        className="inline-flex min-h-btn shrink-0 items-center justify-center gap-2 rounded-2xl border border-border/40 bg-surface px-5 text-button-secondary font-semibold text-accent shadow-xs transition-colors hover:bg-choice-soft active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        Duyệt ngay
        <AdminIcon name="arrow_forward" size={18} />
      </Link>
    </section>
  );
}
