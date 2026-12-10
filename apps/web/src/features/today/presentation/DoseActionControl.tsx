import { describeDoseFailure } from '@src/features/doseConfirmations/application/describeDoseFailure';
import { useDoseConfirmation } from '@src/features/doseConfirmations/application/useDoseConfirmation';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import { Button } from '@src/shared/ui/button/Button';
import type { WeeklyDoseSlot } from '../domain/summarizeDoseWeek';
import { createTodayRepository } from '../infrastructure/createTodayRepository';
import { DoseStatusChip } from './DoseStatusChip';

const repository = createTodayRepository();

export function DoseActionControl({ slot, session }: { slot: WeeklyDoseSlot; session: ProfileSession }) {
  const dose = useDoseConfirmation(repository, session, slot.reminderId ?? '');
  const failure = dose.failure && describeDoseFailure(dose.failure.error);
  const locked = dose.pending !== null;
  const interactive = Boolean(slot.reminderId);
  // Buổi của ngày tới chưa có lời nhắc: không có trạng thái hay nút (BR-092).
  if (!interactive) return null;
  return (
    <div className="week-dose-action-wrap" aria-busy={locked}>
      <div className="week-dose-action-area">
        <DoseStatusChip confirmation={slot.confirmation} />
        {interactive && !slot.confirmation && slot.canConfirm && (
          <Button className="week-btn-take" disabled={locked} onClick={() => void dose.confirm()}>
            {dose.pending === 'confirm' ? 'Đang xác nhận…' : 'Đã dùng'}
          </Button>
        )}
        {interactive && slot.confirmation && slot.canUndo && (
          <Button
            variant="secondary"
            className="week-btn-undo"
            disabled={locked || dose.undoCooldown}
            onClick={() => void dose.undo()}
          >
            {dose.pending === 'undo' ? 'Đang hủy…' : 'Hủy xác nhận'}
          </Button>
        )}
      </div>
      {failure && (
        <div role="alert" className="reminder-callout reminder-callout-danger flex-col gap-2">
          <p>{failure.message}</p>
          {failure.canRetry && dose.failure && (
            <Button variant="secondary" disabled={locked} onClick={() => void dose[dose.failure!.action]()}>
              Thử lại
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
