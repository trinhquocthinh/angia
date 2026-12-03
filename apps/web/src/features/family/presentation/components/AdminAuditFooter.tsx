import type { useAdminAuditEvents } from '../../application/useAdminAuditEvents';

const BTN =
  'min-h-11 rounded-2xl border border-border/45 bg-bg px-4 py-2 text-body text-text-primary transition-colors enabled:hover:bg-accent-soft disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

export function AdminAuditFooter({ events }: { events: ReturnType<typeof useAdminAuditEvents>['events'] }) {
  const busy = events.isFetching || events.isFetchingNextPage;
  if (events.isError) {
    return (
      <div role="status">
        <p className="m-0 text-body text-text-secondary">Không tải được nhật ký. Thử lại.</p>
        <button
          type="button"
          className={`mt-3 ${BTN}`}
          disabled={busy}
          onClick={() => void (events.isFetchNextPageError ? events.fetchNextPage() : events.refetch())}
        >
          Thử lại
        </button>
      </div>
    );
  }
  if (!events.hasNextPage) return null;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        className={`self-start px-5 font-medium ${BTN}`}
        disabled={busy}
        onClick={() => {
          if (!events.isFetching) void events.fetchNextPage();
        }}
      >
        Tải thêm
      </button>
      {events.isFetchingNextPage && (
        <p role="status" className="m-0 text-body text-text-secondary">
          Đang tải thêm…
        </p>
      )}
    </div>
  );
}
