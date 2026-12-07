import { doseConfirmationLabel } from '@src/features/doseConfirmations/application/doseConfirmationLabel';
import type { WeeklyDoseSlot } from '../domain/summarizeDoseWeek';
import { WeekIcon } from './WeekIcon';

export function DoseStatusChip({ confirmation }: { confirmation: WeeklyDoseSlot['confirmation'] }) {
  if (!confirmation) {
    return <span className="week-chip week-chip-pending">Chưa dùng</span>;
  }
  return (
    <span className="week-chip week-chip-taken tabular-nums" role="status">
      <WeekIcon name="check" size={15} />
      <span>{doseConfirmationLabel(confirmation)}</span>
    </span>
  );
}
