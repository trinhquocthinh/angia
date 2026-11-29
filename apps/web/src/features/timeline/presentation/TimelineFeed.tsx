import { useState } from 'react';
import type { TimelineEvent } from '@angia/contracts';
import { formatDay } from '@src/features/measurements/application/formatMeasurement';
import { ProfileSectionIcon } from '@src/features/profiles/presentation/components/ProfileSectionIcon';
import {
  filterTimelineEvents,
  groupTimelineByDay,
  timelineFilterCounts,
  type TimelineDayGroup,
  type TimelineFilter,
} from '../application/groupTimelineByDay';
import { TimelineEventCard } from './TimelineEventCard';
import { TimelineFilterBar } from './TimelineFilterBar';
import { TimelineLoadState } from './TimelineLoadState';
import './timeline-tree.css';

type Props = {
  /** undefined: tự xem, không có link sang đơn (SPEC-042). */
  profileId: string | undefined;
  items: TimelineEvent[] | undefined;
  loading: boolean;
  error: unknown;
  fetchingMore: boolean;
  hasNextPage: boolean;
  retry: () => void;
  loadMore: () => void;
};

function TimelineDayBranch({ group, profileId }: { group: TimelineDayGroup; profileId: string | undefined }) {
  return (
    <li className="timeline-day-group">
      <div className="timeline-day-header">
        <span className="timeline-day-trunk-dot" aria-hidden="true">
          <span className="timeline-day-trunk-core" />
        </span>
        <time dateTime={group.date} className="timeline-day-pill tabular-nums">
          {formatDay(group.date)}
        </time>
        <span className="timeline-day-count tabular-nums">{group.events.length} sự kiện</span>
      </div>
      <ol className="timeline-day-branches">
        {group.events.map((event) => (
          <li key={`${event.kind}:${event.id}`} className="timeline-leaf">
            <TimelineEventCard profileId={profileId} event={event} />
          </li>
        ))}
      </ol>
    </li>
  );
}

export function TimelineFeed({
  profileId,
  items,
  loading,
  error,
  fetchingMore,
  hasNextPage,
  retry,
  loadMore,
}: Props) {
  const [filter, setFilter] = useState<TimelineFilter>('all');
  if (error || loading || !items) return <TimelineLoadState error={error} retry={retry} />;
  if (items.length === 0 && !hasNextPage)
    return (
      <div
        role="status"
        className="profile-bento-card flex flex-col items-center gap-3 border border-dashed border-border/60 px-6 py-10 text-center"
      >
        <ProfileSectionIcon name="history" size={52} />
        <p className="text-body font-medium text-text-secondary">Chưa có sự kiện sức khỏe đã ghi nhận.</p>
      </div>
    );
  const counts = timelineFilterCounts(items);
  const activeFilter = filter !== 'all' && counts[filter] === 0 ? 'all' : filter;
  const groups = groupTimelineByDay(filterTimelineEvents(items, activeFilter));
  return (
    <section
      aria-label="Sự kiện sức khỏe"
      className="flex min-w-0 max-w-full flex-col gap-4"
      aria-busy={fetchingMore}
    >
      <TimelineFilterBar value={activeFilter} counts={counts} onChange={setFilter} />
      <ol className="timeline-tree">
        {groups.map((group) => (
          <TimelineDayBranch key={group.date} group={group} profileId={profileId} />
        ))}
      </ol>
      {hasNextPage && (
        <button
          type="button"
          onClick={loadMore}
          disabled={fetchingMore}
          className="inline-flex min-h-btn cursor-pointer items-center justify-center self-center rounded-2xl bg-accent px-6 text-button-primary font-semibold text-on-accent shadow-stitch-sm transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {fetchingMore ? 'Đang tải thêm…' : 'Xem thêm'}
        </button>
      )}
      {fetchingMore && (
        <p role="status" className="text-center text-caption text-text-secondary">
          Đang tải thêm sự kiện…
        </p>
      )}
    </section>
  );
}
