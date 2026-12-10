import type { DoseSlotList, ReminderRecipients } from '@angia/contracts';
import { useState } from 'react';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import { type DailySlot, toDoseSlotForm } from '../../application/doseSlotForm';
import type { PostSaveReminderPlan } from '../../application/postSaveReminderPlan';
import { toggleRecipient } from '../../application/recipientSelection';
import { PostSaveRecipientSection } from './PostSaveRecipientSection';
import { PostSaveSlotSection } from './PostSaveSlotSection';

type Props = {
  profileId: string;
  displayName: string;
  currentAccountId: string;
  savedSlots: DoseSlotList;
  candidates: ReminderRecipients['candidates'];
  plan: PostSaveReminderPlan;
  pending: boolean;
  error: string | null;
  invalidSlot: string | null;
  onSubmit: (form: ReturnType<typeof toDoseSlotForm>, selectedRecipients: string[]) => void;
  onClearValidation: () => void;
  onSkip: () => void;
};

const SAVE_CLASS =
  'inline-flex min-h-14 w-full cursor-pointer items-center justify-center rounded-2xl bg-accent px-5 text-button-primary font-semibold text-on-accent shadow-stitch-sm transition-colors hover:bg-accent-hover disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const SKIP_CLASS =
  'inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-2xl border border-border bg-surface px-5 text-button-secondary font-semibold text-accent transition-colors hover:bg-accent-soft disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

function FormActionsFooter({ pending, onSkip }: { pending: boolean; onSkip: () => void }) {
  return (
    <div className="flex shrink-0 flex-col gap-2.5 border-t border-border bg-surface px-5 py-4 sm:px-6">
      <button type="submit" data-autofocus="" disabled={pending} className={SAVE_CLASS}>
        {pending ? 'Đang lưu…' : 'Lưu lịch nhắc'}
      </button>
      <button type="button" disabled={pending} onClick={onSkip} className={SKIP_CLASS}>
        Để sau
      </button>
    </div>
  );
}

// Biểu mẫu bật lịch nhắc trong SidePanel: giữ nút hành động cố định ở đáy (Stitch b7168c81).
export function PostSaveReminderForm(props: Props) {
  const { savedSlots, plan, pending, error, invalidSlot, onSubmit, onClearValidation, onSkip } = props;
  const [form, setForm] = useState(() => toDoseSlotForm(savedSlots));
  const [selected, setSelected] = useState<string[]>(() => plan.suggestedRecipientIds);
  const onSlotChange = (slot: DailySlot, value: string) => {
    setForm((current) => ({ ...current, [slot]: value }));
    onClearValidation();
  };
  const onToggle = (accountId: string) => {
    setSelected((current) => toggleRecipient(current, accountId));
    onClearValidation();
  };
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(form, selected);
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-4 sm:px-6">
        <div className="flex items-center gap-2.5 rounded-2xl bg-accent-soft px-3.5 py-2.5 text-caption font-semibold text-accent">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent text-on-accent"
            aria-hidden="true"
          >
            <AdminIcon name="notifications" size={16} />
          </span>
          <span className="min-w-0 truncate">Hồ sơ {props.displayName}</span>
        </div>
        <PostSaveSlotSection
          slots={plan.prescribedSlots}
          form={form}
          invalidSlot={invalidSlot}
          disabled={pending}
          onChange={onSlotChange}
        />
        <PostSaveRecipientSection
          profileId={props.profileId}
          currentAccountId={props.currentAccountId}
          plan={plan}
          candidates={props.candidates}
          selected={selected}
          disabled={pending}
          onToggle={onToggle}
        />
        {error && (
          <p
            role="alert"
            className="rounded-2xl border border-danger/35 bg-danger-soft px-4 py-3 text-caption font-medium text-danger"
          >
            {error}
          </p>
        )}
      </div>
      <FormActionsFooter pending={pending} onSkip={onSkip} />
    </form>
  );
}
