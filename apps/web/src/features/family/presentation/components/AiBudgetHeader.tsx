import { AdminCardHeading } from './AdminCardHeading';
import { AdminClayIcon } from './AdminClayIcon';

export function AiBudgetHeader({ monthLabel }: { monthLabel: string | null }) {
  return (
    <AdminCardHeading
      id="ai-budget-title"
      icon={<AdminClayIcon name="ai-budget" size={40} />}
      title="Chi phí AI tháng này"
      aside={
        monthLabel && (
          <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-caption font-medium text-text-secondary">
            {monthLabel}
          </span>
        )
      }
    />
  );
}
