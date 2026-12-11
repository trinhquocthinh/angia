import type { DailySlot, DoseSlotForm } from '../../application/doseSlotForm';
import type { PrescribedSlotSummary } from '../../application/postSaveReminderPlan';

type Props = {
  slots: readonly PrescribedSlotSummary[];
  form: DoseSlotForm;
  invalidSlot: string | null;
  disabled: boolean;
  onChange: (slot: DailySlot, value: string) => void;
};

function SlotTimeCard({
  entry,
  value,
  isInvalid,
  disabled,
  onChange,
}: {
  entry: PrescribedSlotSummary;
  value: string;
  isInvalid: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const isMissing = entry.existingTime === null;
  const id = `post-save-slot-${entry.slot}`;
  const borderTone = isInvalid
    ? 'border-danger ring-2 ring-danger/20'
    : isMissing
      ? 'border-2 border-accent'
      : 'border border-border';
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface p-4 shadow-xs ${borderTone}`}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={id} className="text-body font-semibold text-text-primary">
            Buổi {entry.label.toLowerCase()}
          </label>
          <span className={`reminder-pill ${isMissing ? 'reminder-pill-muted' : ''}`}>
            {isMissing ? 'Chưa có giờ' : 'Đã có'}
          </span>
        </div>
        <ul className="space-y-0.5 text-caption text-text-secondary">
          {entry.medications.map((line, index) => (
            <li key={`${entry.slot}-${index}`} className="break-words">
              {line}
            </li>
          ))}
        </ul>
      </div>
      <input
        id={id}
        type="time"
        name={entry.slot}
        value={value}
        disabled={disabled}
        aria-label={`Giờ nhắc buổi ${entry.label.toLowerCase()}`}
        aria-invalid={isInvalid || undefined}
        onChange={(event) => onChange(event.target.value)}
        className="reminder-time-input min-h-12 w-full min-w-[132px] sm:w-[144px]"
      />
    </div>
  );
}

// Mục 1 theo Stitch b7168c81: giờ nhắc các buổi trong đơn, phân biệt "Đã có" vs "Chưa có giờ", không cắt số ở 360px.
export function PostSaveSlotSection({ slots, form, invalidSlot, disabled, onChange }: Props) {
  return (
    <section aria-labelledby="post-save-times-title" className="flex flex-col gap-3">
      <div className="space-y-1">
        <h3
          id="post-save-times-title"
          className="auth-heading text-heading-2 font-semibold text-text-primary"
        >
          Giờ nhắc các buổi trong đơn
        </h3>
        <p className="text-caption text-text-secondary">
          Giờ theo thứ tự Sáng &lt; Trưa &lt; Chiều &lt; Tối (giờ Việt Nam). Buổi đã cài trước đó được giữ
          nguyên.
        </p>
      </div>
      <div className="flex flex-col gap-3">
        {slots.map((entry) => (
          <SlotTimeCard
            key={entry.slot}
            entry={entry}
            value={form[entry.slot]}
            isInvalid={invalidSlot === entry.slot}
            disabled={disabled}
            onChange={(value) => onChange(entry.slot, value)}
          />
        ))}
      </div>
    </section>
  );
}
