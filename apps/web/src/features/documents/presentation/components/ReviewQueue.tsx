import { groupQueueByDay } from '../../application/reviewQueue';
import type { SourceDocument } from '../../application/reviewPorts';
import { MoreButton } from './MoreButton';
import { ReviewQueueItem } from './ReviewQueueItem';
import './review-motion.css';

type ReviewQueueProps = {
  documents: SourceDocument[];
  profileNames: Map<string, string>;
  activeId: string | null;
  loading: boolean;
  error: boolean;
  retry: () => void;
  /** F09a: còn trang sau thì hiện "Xem thêm". */
  more?: { loading: boolean; load: () => void } | null;
};

// Design §6 `/review` & Stitch bb3e9ab1: khung xương khi tải, thẻ lỗi + Thử lại, trạng thái rỗng thân mật.
export function ReviewQueue(props: ReviewQueueProps) {
  const { documents, loading, error, more } = props;
  return (
    <section
      aria-labelledby="review-queue-title"
      className="review-queue flex flex-col overflow-hidden rounded-3xl bg-surface shadow-card"
    >
      <div className="review-queue-header flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="profile-porcelain-tile h-11 w-11 rounded-2xl" aria-hidden="true">
            <img src="/images/documents/doc-queue-tray.svg" alt="" width={26} height={26} />
          </span>
          <h2
            id="review-queue-title"
            className="auth-heading whitespace-nowrap text-heading-2 font-semibold text-accent"
          >
            Chờ xác nhận
          </h2>
        </div>
        {!loading && !error && (
          <span className="whitespace-nowrap rounded-full bg-secondary-container px-3 py-1 text-caption font-bold text-on-secondary-container tabular-nums">
            {documents.length}
            {more ? '+' : ''} giấy tờ
          </span>
        )}
      </div>
      <div className="review-queue-body flex flex-col gap-4">
        <QueueBody {...props} />
        {more && !loading && !error && <MoreButton {...more} />}
      </div>
    </section>
  );
}

function QueueEmpty() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl bg-accent-soft/75 px-6 py-10 text-center text-body text-text-secondary">
      <span className="profile-porcelain-tile h-14 w-14 rounded-2xl" aria-hidden="true">
        <img src="/images/documents/doc-queue-tray.svg" alt="" width={32} height={32} />
      </span>
      <p className="font-semibold text-text-primary">Không còn giấy tờ nào chờ kiểm tra.</p>
      <p className="text-caption text-text-secondary">
        Ảnh đơn thuốc hoặc kết quả xét nghiệm mới tải lên sẽ xuất hiện tại đây.
      </p>
    </div>
  );
}

function QueueBody({ documents, profileNames, activeId, loading, error, retry }: ReviewQueueProps) {
  if (loading)
    return (
      <div role="status" aria-label="Đang tải hàng đợi" className="review-queue-list">
        {[0, 1, 2].map((key) => (
          <div key={key} className="review-shimmer h-28 rounded-2xl bg-accent-soft" />
        ))}
      </div>
    );
  if (error)
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-3 rounded-2xl bg-danger-soft p-5 text-caption text-danger"
      >
        <p className="font-medium">Không tải được danh sách chờ kiểm tra.</p>
        <button
          type="button"
          onClick={retry}
          className="min-h-11 rounded-xl bg-surface px-4 font-semibold text-accent shadow-stitch-sm"
        >
          Thử lại
        </button>
      </div>
    );
  if (documents.length === 0) return <QueueEmpty />;
  return (
    <div className="flex flex-col gap-5">
      {groupQueueByDay(documents, new Date()).map((group) => (
        <div key={group.label} className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 px-0.5 text-caption text-text-secondary">
            <h3 className="inline-flex items-center gap-2 font-semibold tracking-wide text-text-primary">
              <span className="h-2 w-2 rounded-full bg-secondary/70" aria-hidden="true" />
              {group.label}
            </h3>
            <span className="whitespace-nowrap rounded-full bg-surface-container px-2.5 py-0.5 font-medium tabular-nums">
              {group.documents.length} tài liệu
            </span>
          </div>
          <ul className="review-queue-list">
            {group.documents.map((document) => (
              <li key={document.id}>
                <ReviewQueueItem
                  document={document}
                  profileName={profileNames.get(document.healthProfileId) ?? 'Hồ sơ'}
                  active={document.id === activeId}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
