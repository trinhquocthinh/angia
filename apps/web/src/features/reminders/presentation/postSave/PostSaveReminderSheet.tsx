import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { SidePanel } from '@src/shared/ui/SidePanel';
import '@src/shared/styles/reminders.css';
import type { DoseSlotRepository } from '../../application/ports';
import {
  describePostSaveSubtitle,
  type PostSavePrescriptionItem,
} from '../../application/postSaveReminderPlan';
import type { ReminderRecipientRepository } from '../../application/recipientPorts';
import { usePostSaveReminder } from '../../application/usePostSaveReminder';
import { createDoseSlotRepository } from '../../infrastructure/createDoseSlotRepository';
import { createReminderRecipientRepository } from '../../infrastructure/createReminderRecipientRepository';
import { PostSaveReminderForm } from './PostSaveReminderForm';
import { PostSaveReminderSavedView } from './PostSaveReminderSavedView';

const defaultDoseSlotsRepo = createDoseSlotRepository();
const defaultRecipientsRepo = createReminderRecipientRepository();

export type PostSaveReminderSheetProps = {
  profile: ProfileListItem;
  session: ProfileSession;
  items: readonly PostSavePrescriptionItem[];
  onDone: () => void;
  doseSlotsRepo?: DoseSlotRepository;
  recipientsRepo?: ReminderRecipientRepository;
};

function LoadErrorState({ onRetry, onSkip }: { onRetry: () => void; onSkip: () => void }) {
  return (
    <div className="flex flex-1 flex-col gap-4 px-5 py-6 sm:px-6">
      <p
        role="alert"
        className="rounded-2xl border border-danger/35 bg-danger-soft px-4 py-3 text-body text-danger"
      >
        Không thể tải cấu hình nhắc thuốc hiện tại. Bạn có thể thử lại hoặc cài đặt sau.
      </p>
      <div className="mt-auto flex flex-col gap-2.5">
        <button
          type="button"
          data-autofocus=""
          onClick={onRetry}
          className="inline-flex min-h-14 w-full cursor-pointer items-center justify-center rounded-2xl bg-accent px-5 text-button-primary font-semibold text-on-accent hover:bg-accent-hover"
        >
          Thử lại
        </button>
        <button
          type="button"
          onClick={onSkip}
          className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-2xl border border-border bg-surface px-5 text-button-secondary font-semibold text-accent hover:bg-accent-soft"
        >
          Để sau
        </button>
      </div>
    </div>
  );
}

// Sheet bật lịch nhắc ngay sau lưu/duyệt đơn thuốc (E37-S3-T1, tải động lazy để giữ gói đầu review ≤ 200 KB).
export function PostSaveReminderSheet({
  profile,
  session,
  items,
  onDone,
  doseSlotsRepo = defaultDoseSlotsRepo,
  recipientsRepo = defaultRecipientsRepo,
}: PostSaveReminderSheetProps) {
  const state = usePostSaveReminder({
    profile,
    session,
    items,
    doseSlotsRepo,
    recipientsRepo,
    onSkip: onDone,
  });
  const loadFailed = state.slotsQuery.isError || state.recipientsQuery.isError;
  const visible = loadFailed || state.prompted || Boolean(state.plan?.shouldPrompt) || state.saved;
  if (!visible) return null;
  const subtitle = state.plan
    ? describePostSaveSubtitle(profile.displayName, state.plan)
    : `Kiểm tra lịch nhắc thuốc cho ${profile.displayName}.`;
  const retry = () => {
    void state.slotsQuery.refetch();
    void state.recipientsQuery.refetch();
  };
  return (
    <SidePanel
      titleId="post-save-reminder-title"
      title="Bật lịch nhắc cho đơn vừa lưu"
      subtitle={subtitle}
      closeLabel="Đóng"
      pending={state.pending}
      onClose={onDone}
    >
      {loadFailed ? (
        <LoadErrorState onRetry={retry} onSkip={onDone} />
      ) : state.saved ? (
        <PostSaveReminderSavedView profileId={profile.id} displayName={profile.displayName} onDone={onDone} />
      ) : state.plan && state.slotsQuery.data && state.recipientsQuery.data ? (
        <PostSaveReminderForm
          profileId={profile.id}
          displayName={profile.displayName}
          currentAccountId={session.account.id}
          savedSlots={state.slotsQuery.data}
          candidates={state.recipientsQuery.data.candidates}
          plan={state.plan}
          pending={state.pending}
          error={state.error}
          invalidSlot={state.invalidSlot}
          onSubmit={state.submit}
          onClearValidation={state.clearValidation}
          onSkip={onDone}
        />
      ) : null}
    </SidePanel>
  );
}
