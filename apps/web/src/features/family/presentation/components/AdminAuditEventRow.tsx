import type { AdminAuditEvent } from '../../application/ports';
import { adminAuditActionLabel } from '../../application/adminAuditActionLabel';
import { adminAuditCategory, type AdminAuditCategoryTone } from '../../application/adminAuditCategory';
import { formatAdminVietnamTime } from '../../application/formatAdminVietnamTime';
import { shortenAdminId } from '../../application/shortenAdminId';

const DOT_TONE: Record<AdminAuditCategoryTone, string> = {
  security: 'bg-secondary',
  family: 'bg-accent',
  account: 'bg-text-secondary',
  system: 'bg-border',
};

const BADGE_TONE: Record<AdminAuditCategoryTone, string> = {
  security: 'bg-secondary-container text-on-secondary-container',
  family: 'bg-accent-soft text-accent',
  account: 'border border-border/40 bg-surface text-text-secondary',
  system: 'border border-border/40 bg-surface text-text-secondary',
};

export function AdminAuditEventRow({ event }: { event: AdminAuditEvent }) {
  const category = adminAuditCategory(event.action);
  const targets = [
    ...(event.familyId ? [{ label: 'Nhà', id: event.familyId }] : []),
    ...(event.targetAccountId ? [{ label: 'Đối tượng: tài khoản', id: event.targetAccountId }] : []),
    ...(event.targetProfileId ? [{ label: 'hồ sơ', id: event.targetProfileId }] : []),
  ];
  return (
    <li className="flex min-w-0 flex-col gap-1.5 border-t border-border/30 px-3.5 py-2.5 break-words transition-colors first:border-t-0 hover:bg-accent-soft/40 md:flex-row md:items-center md:justify-between md:gap-4">
      <div className="flex min-w-0 items-start gap-2.5 md:items-center">
        <span
          aria-hidden="true"
          className={`mt-2 size-2.5 shrink-0 rounded-full md:mt-0 ${DOT_TONE[category.tone]}`}
        />
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-body font-medium text-text-primary">
              {adminAuditActionLabel(event.action)}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-caption font-semibold ${BADGE_TONE[category.tone]}`}
            >
              {category.label}
            </span>
          </div>
          <p className="m-0 text-caption text-text-secondary tabular-nums">
            <time dateTime={event.occurredAt}>{formatAdminVietnamTime(event.occurredAt)}</time>
            {' · '}
            {event.actorAccountId === 'system_admin' ? (
              'Quản trị hệ thống'
            ) : (
              <span title={event.actorAccountId}>Tài khoản {shortenAdminId(event.actorAccountId)}</span>
            )}
          </p>
        </div>
      </div>
      {targets.length > 0 && (
        <p className="m-0 flex flex-wrap items-center gap-1.5 pl-5 text-caption text-text-secondary md:justify-end md:pl-0">
          {targets.map((target) => (
            <span
              key={target.label}
              title={target.id}
              className="rounded-xl border border-border/35 bg-surface px-2 py-0.5 tabular-nums"
            >
              {target.label} {shortenAdminId(target.id)}
            </span>
          ))}
        </p>
      )}
    </li>
  );
}
