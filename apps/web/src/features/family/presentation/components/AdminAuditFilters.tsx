import { useState } from 'react';
import type { AdminAuditQuery } from '../../application/ports';
import type { AdminAuditFilterErrors } from '../../application/AdminAuditFilters';
import { emptyAdminAuditFilters } from '../../application/AdminAuditFilters';
import { mapAdminAuditFilters } from '../../application/mapAdminAuditFilters';
import { AdminAuditFilterFields } from './AdminAuditFilterFields';

export function AdminAuditFilters({ onApply }: { onApply: (query: AdminAuditQuery) => void }) {
  const [draft, setDraft] = useState(emptyAdminAuditFilters);
  const [errors, setErrors] = useState<AdminAuditFilterErrors>({});
  const update = (key: keyof typeof draft, value: string) =>
    setDraft((previous) => ({ ...previous, [key]: value }));
  const clear = () => {
    setDraft(emptyAdminAuditFilters);
    setErrors({});
    onApply({ limit: 50 });
  };
  return (
    <form
      noValidate
      aria-label="Lọc nhật ký"
      className="flex min-w-0 flex-col gap-3.5 rounded-2xl border border-border/35 bg-bg/70 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const result = mapAdminAuditFilters(draft);
        setErrors(result.errors);
        if (result.query) onApply(result.query);
      }}
    >
      <AdminAuditFilterFields draft={draft} errors={errors} onChange={update} />
      <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
        <div className="flex flex-wrap gap-2.5">
          <button
            type="submit"
            className="min-h-11 rounded-2xl bg-accent px-5 py-2 text-body font-semibold text-on-accent transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Áp dụng
          </button>
          <button
            type="button"
            className="min-h-11 rounded-2xl border border-border/45 bg-surface px-4 py-2 text-body text-text-primary transition-colors hover:bg-accent-soft disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            onClick={clear}
          >
            Xoá lọc
          </button>
        </div>
        <p className="m-0 text-caption text-text-secondary">
          Nhóm theo ngày (giờ Việt Nam) · Tối đa 50 sự kiện/lượt tải
        </p>
      </div>
    </form>
  );
}
