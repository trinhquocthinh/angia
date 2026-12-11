import type { DocumentEntry } from '@angia/contracts';
import type { EntryTypeFilter } from '../../application/documentEntryPorts';
import { groupEntriesByMonth } from '../../application/groupEntriesByMonth';
import { DocumentEntryCard } from './DocumentEntryCard';
import { EntryListPlaceholder } from './EntryListPlaceholder';

type Props = {
  profileId?: string | undefined;
  type?: EntryTypeFilter | undefined;
  items: DocumentEntry[] | undefined;
  loading: boolean;
  error: boolean;
  retry: () => void;
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;
  onOpen: (entry: DocumentEntry) => void;
  onReuse?: ((entry: DocumentEntry) => void) | undefined;
};

// Dòng thời gian theo tháng (Stitch 10424d70) + nút "Xem thêm" khi còn trang.
export function DocumentEntryList({
  profileId,
  type,
  items,
  loading,
  error,
  retry,
  hasMore,
  loadingMore,
  loadMore,
  onOpen,
  onReuse,
}: Props) {
  if (loading) return <EntryListPlaceholder state="loading" retry={retry} />;
  if (error || !items) return <EntryListPlaceholder state="error" retry={retry} />;
  if (items.length === 0)
    return <EntryListPlaceholder state="empty" retry={retry} profileId={profileId} type={type} />;
  return (
    <div className="flex flex-col gap-6">
      {groupEntriesByMonth(items).map((month) => (
        <section key={month.key} aria-labelledby={`month-${month.key}`} className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2
              id={`month-${month.key}`}
              className="flex items-center gap-2 text-heading-2 font-semibold text-accent"
            >
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-accent" />
              {month.label}
            </h2>
            <span className="text-caption text-text-secondary">{month.items.length} mục</span>
          </div>
          {month.items.map((entry) => (
            <DocumentEntryCard key={entry.id} entry={entry} onOpen={onOpen} onReuse={onReuse} />
          ))}
        </section>
      ))}
      {hasMore && (
        <button
          type="button"
          disabled={loadingMore}
          onClick={loadMore}
          className="min-h-12 self-center rounded-xl border border-border bg-surface px-5 text-button-secondary font-semibold text-accent disabled:opacity-55"
        >
          {loadingMore ? 'Đang tải…' : 'Xem thêm'}
        </button>
      )}
    </div>
  );
}
