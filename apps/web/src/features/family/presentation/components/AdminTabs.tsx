import { Link } from '@tanstack/react-router';
import { adminTabs } from '../../application/adminTabs';
import type { AdminTabKey } from '../../application/parseAdminTab';
import { AdminClayIcon } from './AdminClayIcon';

type AdminTabsProps = {
  active: AdminTabKey;
  familiesCount: number;
  accountsCount: number;
};

const BASE =
  'relative flex min-h-btn min-w-0 items-center gap-3 rounded-2xl border px-3.5 py-3 text-left no-underline shadow-stitch-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:gap-3.5 sm:px-4 sm:py-3.5';
const ACTIVE = 'border-accent/45 bg-accent-soft text-accent';
const IDLE = 'border-border bg-surface text-text-primary hover:border-accent/45 hover:bg-accent-soft';

export function AdminTabs({ active, familiesCount, accountsCount }: AdminTabsProps) {
  return (
    <nav aria-label="Phân mục quản trị hệ thống" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {adminTabs().map((item) => {
        const isCurrent = item.key === active;
        const subtitle =
          item.key === 'families' ? `${familiesCount} nhóm · ${accountsCount} tài khoản` : item.subtitle;
        return (
          <Link
            key={item.key}
            to="/admin"
            search={item.key === 'overview' ? {} : { tab: item.key }}
            activeOptions={{ exact: true, includeSearch: true }}
            aria-current={isCurrent ? 'page' : undefined}
            className={`${BASE} ${isCurrent ? ACTIVE : IDLE}`}
          >
            {isCurrent && (
              <span aria-hidden="true" className="absolute top-2.5 right-2.5 size-2 rounded-full bg-accent" />
            )}
            <AdminClayIcon name={item.icon} size={40} />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="block text-caption font-semibold text-current sm:text-body">{item.label}</span>
              <span className="hidden truncate text-caption text-text-secondary sm:block">{subtitle}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
