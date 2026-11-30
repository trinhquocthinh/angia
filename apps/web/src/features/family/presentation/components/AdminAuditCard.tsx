import type { useAdminAuditEvents } from '../../application/useAdminAuditEvents';
import { AdminCardHeading } from './AdminCardHeading';
import { AdminClayIcon } from './AdminClayIcon';
import { AdminAuditFilters } from './AdminAuditFilters';
import { AdminAuditEventList } from './AdminAuditEventList';
import { AdminAuditFooter } from './AdminAuditFooter';

export function AdminAuditCard({ state }: { state: ReturnType<typeof useAdminAuditEvents> }) {
  const { events, applyFilters } = state;
  const loadedCount = events.data?.pages.reduce((total, page) => total + page.items.length, 0) ?? 0;
  return (
    <article
      aria-label="Nhật ký quản trị"
      className="profile-bento-card [&_select:focus-visible]:outline-2 [&_select:focus-visible]:outline-offset-2 [&_select:focus-visible]:outline-focus flex min-w-0 flex-col gap-5 p-5 sm:p-6"
    >
      <AdminCardHeading
        icon={<AdminClayIcon name="audit-history" size={40} />}
        title="Nhật ký quản trị"
        aside={
          !events.isPending && !events.isError && loadedCount > 0 ? (
            <span className="shrink-0 rounded-full bg-secondary-container px-3 py-1 text-caption font-semibold text-on-secondary-container tabular-nums">
              {loadedCount}
              {events.hasNextPage ? '+' : ''} sự kiện
            </span>
          ) : undefined
        }
      />
      <AdminAuditFilters onApply={applyFilters} />
      {events.isPending ? (
        <p role="status" className="m-0 text-body text-text-secondary">
          Đang tải nhật ký…
        </p>
      ) : (
        <>
          <AdminAuditEventList events={events} />
          <AdminAuditFooter events={events} />
        </>
      )}
    </article>
  );
}
