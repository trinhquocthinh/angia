import type { SelfReminder } from '@angia/contracts';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import { describeDoseFailure } from '@src/features/doseConfirmations/application/describeDoseFailure';
import { doseConfirmationLabel } from '@src/features/doseConfirmations/application/doseConfirmationLabel';
import { useDoseConfirmation } from '@src/features/doseConfirmations/application/useDoseConfirmation';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import { Button } from '@src/shared/ui/button/Button';
import { createTodayRepository } from '../infrastructure/createTodayRepository';

const repository = createTodayRepository();

export function TodayDoseControl({ reminder, session }: { reminder: SelfReminder; session: ProfileSession }) {
  const dose = useDoseConfirmation(repository, session, reminder.id);
  const failure = dose.failure && describeDoseFailure(dose.failure.error);
  const locked = dose.pending !== null;
  return (
    <div className="mt-auto flex flex-col gap-3 pt-1" aria-busy={locked}>
      {reminder.confirmation && (
        <div className="today-confirmed-strip">
          <AdminIcon name="check_circle" size={18} />
          <p role="status" className="text-caption font-semibold tabular-nums">
            {doseConfirmationLabel(reminder.confirmation)}
          </p>
        </div>
      )}
      {!reminder.confirmation && reminder.canConfirm && (
        <Button
          className="w-full rounded-2xl shadow-xs"
          disabled={locked}
          onClick={() => void dose.confirm()}
        >
          <AdminIcon name="check" size={18} />
          {dose.pending === 'confirm' ? 'Đang xác nhận…' : 'Đã dùng'}
        </Button>
      )}
      {reminder.confirmation && reminder.canUndo && (
        <Button
          variant="secondary"
          className="w-full rounded-2xl"
          disabled={locked}
          onClick={() => void dose.undo()}
        >
          {dose.pending === 'undo' ? 'Đang hủy…' : 'Hủy xác nhận'}
        </Button>
      )}
      {failure && (
        <div role="alert" className="reminder-callout reminder-callout-danger flex-col gap-3">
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
