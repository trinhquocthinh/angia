import type { useAdminAuditEvents } from '../../application/useAdminAuditEvents';
import { groupAdminAuditEvents } from '../../application/groupAdminAuditEvents';
import { AdminAuditEventRow } from './AdminAuditEventRow';

export function AdminAuditEventList({
  events,
}: {
  events: ReturnType<typeof useAdminAuditEvents>['events'];
}) {
  if (events.isError && !events.isFetchNextPageError) return null;
  const items = events.data?.pages.flatMap((page) => page.items) ?? [];
  if (!items.length) {
    return events.isError ? null : (
      <p
        role="status"
        className="m-0 rounded-2xl border border-border/35 bg-bg p-5 text-body text-text-secondary"
      >
        Chưa có sự kiện nào khớp bộ lọc.
      </p>
    );
  }
  const groups = groupAdminAuditEvents(items);
  return (
    <div
      className="flex min-w-0 flex-col gap-4 overflow-y-auto pr-1"
      style={{ maxHeight: 'min(64vh, 640px)' }}
      role="region"
      aria-label="Danh sách nhật ký quản trị"
      tabIndex={0}
    >
      {groups.map((group) => (
        <div key={group.dayLabel} className="flex min-w-0 flex-col gap-2">
          <div className="sticky top-0 z-10 flex items-center justify-between gap-2 rounded-xl border border-border/35 bg-surface px-3.5 py-1.5">
            <h3 className="m-0 text-caption font-semibold text-accent tabular-nums">{group.dayLabel}</h3>
            <span className="text-caption text-text-secondary tabular-nums">
              {group.events.length} sự kiện
            </span>
          </div>
          <ul className="m-0 flex min-w-0 list-none flex-col overflow-hidden rounded-2xl border border-border/35 bg-bg p-0">
            {group.events.map((event) => (
              <AdminAuditEventRow key={event.id} event={event} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
