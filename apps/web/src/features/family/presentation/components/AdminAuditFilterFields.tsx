import { useId } from 'react';
import type { AdminAuditFilters, AdminAuditFilterErrors } from '../../application/AdminAuditFilters';
import { adminAuditActionLabels } from '../../application/adminAuditActionLabel';
import { AdminSelect } from './AdminSelect';
import { AdminAuditFilterInput } from './AdminAuditFilterInput';

type Props = {
  draft: AdminAuditFilters;
  errors: AdminAuditFilterErrors;
  onChange: (key: keyof AdminAuditFilters, value: string) => void;
};

export function AdminAuditFilterFields({ draft, errors, onChange }: Props) {
  const dateErrorId = useId();
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {(['from', 'to'] as const).map((key) => (
        <AdminAuditFilterInput
          key={key}
          label={key === 'from' ? 'Từ ngày' : 'Đến ngày'}
          type="date"
          value={draft[key]}
          onChange={(value) => onChange(key, value)}
          describedBy={errors.dates ? dateErrorId : undefined}
        />
      ))}
      <label className="flex min-w-0 flex-col gap-1.5 text-caption font-medium text-text-secondary sm:col-span-2 lg:col-span-1">
        <span>Loại sự kiện</span>
        <AdminSelect value={draft.action} onChange={(event) => onChange('action', event.target.value)}>
          <option value="">Tất cả</option>
          {Object.entries(adminAuditActionLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </AdminSelect>
      </label>
      <AdminAuditFilterInput
        label="Mã nhà"
        value={draft.familyId}
        onChange={(value) => onChange('familyId', value)}
        error={errors.familyId}
      />
      <div className="min-w-0 lg:col-span-2">
        <AdminAuditFilterInput
          label="Mã tài khoản"
          value={draft.accountId}
          onChange={(value) => onChange('accountId', value)}
          error={errors.accountId}
        />
      </div>
      {errors.dates && (
        <p
          id={dateErrorId}
          role="status"
          className="m-0 text-caption text-danger sm:col-span-2 lg:col-span-3"
        >
          {errors.dates}
        </p>
      )}
    </div>
  );
}
