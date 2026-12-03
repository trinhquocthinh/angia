import { AdminCardHeading } from '@src/features/family/presentation/components/AdminCardHeading';
import { AdminClayIcon } from '@src/features/family/presentation/components/AdminClayIcon';

export function ScanQuotaHeading({ month }: { month: string | null }) {
  return (
    <AdminCardHeading
      id="scan-quota-title"
      icon={<AdminClayIcon name="scan-quota" size={40} />}
      title="Hạn mức lượt nhận diện"
      aside={
        month && (
          <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-caption font-medium text-text-secondary">
            Tháng {month}
          </span>
        )
      }
    />
  );
}
