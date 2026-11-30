import { Link } from '@tanstack/react-router';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import { reviewItemState } from '../../application/reviewQueuePolling';
import type { SourceDocument } from '../../application/reviewPorts';
import { ReviewItemChip } from './ReviewItemChip';

const TYPES: Record<string, { title: string; icon: string }> = {
  device_reading: { title: 'Màn hình máy đo', icon: '/images/documents/doc-monitor.svg' },
  prescription: { title: 'Đơn thuốc', icon: '/images/documents/doc-prescription.svg' },
  lab_result: { title: 'Kết quả xét nghiệm', icon: '/images/documents/doc-lab.svg' },
};

const time = (iso: string) =>
  new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));

type ReviewQueueItemProps = { document: SourceDocument; profileName: string; active: boolean };

// Thẻ giấy tờ chờ duyệt đồng bộ Clay Bento v2.0: icon clay vector, hồ sơ, trạng thái và lối mở rõ ràng.
export function ReviewQueueItem({ document, profileName, active }: ReviewQueueItemProps) {
  const type = TYPES[document.type ?? ''] ?? {
    title: 'Hình chụp giấy tờ',
    icon: '/images/documents/doc-file.svg',
  };
  return (
    <Link
      to="/review/$documentId"
      params={{ documentId: document.id }}
      aria-current={active ? 'page' : undefined}
      className="review-queue-item group relative flex h-full flex-col gap-3.5 transition-all duration-200 active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <span className="flex flex-wrap items-start justify-between gap-2.5">
        <span className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="profile-porcelain-tile h-12 w-12 rounded-2xl">
            <img src={type.icon} alt="" width={28} height={28} loading="lazy" />
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span
              className={`truncate text-body ${active ? 'font-bold text-accent' : 'font-semibold text-text-primary group-hover:text-accent'}`}
            >
              {type.title}
            </span>
            <span className="inline-flex min-w-0 items-center gap-1.5 text-caption text-text-secondary">
              <span
                aria-hidden="true"
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[10px] font-bold text-accent"
              >
                {profileName.trim().slice(0, 1)}
              </span>
              <span className="truncate">{profileName}</span>
            </span>
          </span>
        </span>
        <ReviewItemChip state={reviewItemState(document)} />
      </span>
      <span className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/30 pt-2.5 text-caption text-text-secondary">
        <span className="tabular-nums">Tải lên · {time(document.createdAt)}</span>
        <span className="review-queue-cta inline-flex items-center gap-1 font-semibold text-accent">
          {active ? 'Đang xem' : 'Xem & duyệt'}
          {!active && <AdminIcon name="arrow_forward" size={15} />}
        </span>
      </span>
    </Link>
  );
}
