import type { DoseSlotList, ReminderRecipients } from '@angia/contracts';
import { canManageProfileGuardians } from '@src/features/profiles/application/canManageProfileGuardians';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { DOSE_SLOTS, type DailySlot, type DoseSlotForm, validateDoseSlotForm } from './doseSlotForm';
import type { DoseSlotTimes } from './ports';
import { validateRecipientSelection } from './recipientSelection';

export type PostSavePrescriptionItem = {
  name: string;
  strength: string | null;
  quantityPerDose: number | null;
  doseUnit: string | null;
  slots: readonly ('morning' | 'noon' | 'afternoon' | 'evening' | 'as_needed')[];
};

export type PrescribedSlotSummary = {
  slot: DailySlot;
  label: string;
  medications: string[];
  existingTime: string | null;
};

type PostSaveRecipientBranch = 'linked' | 'minor_guardian' | 'assigned_adult';

export type PostSaveReminderPlan = {
  shouldPrompt: boolean;
  branch: PostSaveRecipientBranch;
  prescribedSlots: PrescribedSlotSummary[];
  missingSlots: DailySlot[];
  needsRecipients: boolean;
  suggestedRecipientIds: string[];
  autoSuggestedSingleMain: boolean;
  linkedDisplayName: string;
};

export type BuildPlanInput = {
  profile: ProfileListItem;
  session: ProfileSession;
  items: readonly PostSavePrescriptionItem[];
  savedSlots: DoseSlotList;
  recipientsData: ReminderRecipients;
};

export type SubmissionValidation =
  | { ok: true; slots: DoseSlotTimes; recipientAccountIds: string[] | null }
  | { ok: false; slot?: DailySlot; message: string };

const SLOT_LABELS: Record<DailySlot, string> = {
  morning: 'Sáng',
  noon: 'Trưa',
  afternoon: 'Chiều',
  evening: 'Tối',
};

function formatMedicationLine(item: PostSavePrescriptionItem): string {
  const head = [item.name.trim(), item.strength?.trim()].filter(Boolean).join(' ');
  const dose =
    item.quantityPerDose !== null
      ? [String(item.quantityPerDose), item.doseUnit?.trim()].filter(Boolean).join(' ')
      : '';
  return dose ? `${head} · ${dose}` : head;
}

function extractPrescribedSlots(
  items: readonly PostSavePrescriptionItem[],
  savedSlots: DoseSlotList,
): PrescribedSlotSummary[] {
  const savedBySlot = new Map(savedSlots.map((entry) => [entry.slot, entry.time]));
  const result: PrescribedSlotSummary[] = [];
  for (const { slot, label } of DOSE_SLOTS) {
    const meds = items.filter((item) => item.slots.includes(slot)).map(formatMedicationLine);
    if (meds.length === 0) continue;
    result.push({ slot, label, medications: meds, existingTime: savedBySlot.get(slot) ?? null });
  }
  return result;
}

// SPEC-025/026/070, BR-036/039/074: dựng kế hoạch mở Sheet bật lịch nhắc theo đúng 3 nhánh người nhận.
export function buildPostSaveReminderPlan({
  profile,
  session,
  items,
  savedSlots,
  recipientsData,
}: BuildPlanInput): PostSaveReminderPlan {
  const prescribedSlots = extractPrescribedSlots(items, savedSlots);
  const missingSlots = prescribedSlots.filter((entry) => !entry.existingTime).map((entry) => entry.slot);
  const guardianManaged = canManageProfileGuardians(profile, session);
  const branch: PostSaveRecipientBranch =
    recipientsData.mode === 'linked' ? 'linked' : guardianManaged ? 'minor_guardian' : 'assigned_adult';
  const needsRecipients = branch === 'assigned_adult' && recipientsData.recipients.length === 0;
  const shouldPrompt = prescribedSlots.length > 0 && (missingSlots.length > 0 || needsRecipients);
  const autoSuggestedSingleMain =
    needsRecipients &&
    recipientsData.candidates.length === 1 &&
    recipientsData.candidates[0]?.accountId === session.account.id;
  const suggestedRecipientIds =
    branch !== 'assigned_adult'
      ? []
      : recipientsData.recipients.length > 0
        ? recipientsData.recipients.map((item) => item.accountId)
        : autoSuggestedSingleMain
          ? [recipientsData.candidates[0]!.accountId]
          : [];
  const linkedDisplayName = recipientsData.recipients[0]?.displayName ?? profile.displayName;
  return {
    shouldPrompt,
    branch,
    prescribedSlots,
    missingSlots,
    needsRecipients,
    suggestedRecipientIds,
    autoSuggestedSingleMain,
    linkedDisplayName,
  };
}

// SPEC-025/026: mọi buổi trong đơn phải có giờ, gộp với buổi ngoài đơn và giữ thứ tự Sáng < Trưa < Chiều < Tối.
export function validatePostSaveReminderSubmission({
  plan,
  form,
  selectedRecipients,
}: {
  plan: PostSaveReminderPlan;
  form: DoseSlotForm;
  selectedRecipients: string[];
}): SubmissionValidation {
  for (const entry of plan.prescribedSlots) {
    if (!form[entry.slot].slice(0, 5)) {
      return { ok: false, slot: entry.slot, message: `Chọn giờ cho buổi ${entry.label}.` };
    }
  }
  const slotCheck = validateDoseSlotForm(form);
  if (!slotCheck.ok) return slotCheck;
  if (plan.branch === 'assigned_adult') {
    const recipientCheck = validateRecipientSelection(selectedRecipients);
    if (!recipientCheck.ok) return recipientCheck;
    return { ok: true, slots: slotCheck.slots, recipientAccountIds: recipientCheck.ids };
  }
  return { ok: true, slots: slotCheck.slots, recipientAccountIds: null };
}

export function describePostSaveSubtitle(profileName: string, plan: PostSaveReminderPlan): string {
  const names = plan.prescribedSlots.map((entry) => SLOT_LABELS[entry.slot]).join(', ');
  if (plan.missingSlots.length === 0 && plan.needsRecipients) {
    return `Hồ sơ ${profileName} đã có giờ buổi ${names} nhưng chưa chọn người nhận nhắc. Xác nhận người nhận để bật thông báo đúng buổi.`;
  }
  return `Hồ sơ ${profileName} có đơn thuốc buổi ${names} chưa đủ lịch nhắc. Chọn giờ uống và xác nhận để nhận thông báo đúng buổi.`;
}
