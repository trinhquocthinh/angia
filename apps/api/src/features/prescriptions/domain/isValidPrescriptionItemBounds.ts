import type { DoseSlot } from './Prescription.js';

export interface PrescriptionItemBoundsInput {
  readonly name: string;
  readonly slots: readonly DoseSlot[];
  readonly durationDays: number | null;
  readonly totalQuantity: number | null;
  readonly minIntervalText?: string | null | undefined;
}

const DAILY_SLOTS = new Set<DoseSlot>(['morning', 'noon', 'afternoon', 'evening']);

function hasValidSlots(slots: readonly DoseSlot[]): boolean {
  if (slots.length === 1 && slots[0] === 'as_needed') return true;
  return slots.length >= 1 && slots.every((slot) => DAILY_SLOTS.has(slot));
}

// SPEC-086 (TC-948): chuyển kiểm tra miền/độ dài từng dòng thuốc từ DB CHECK lên tầng Domain.
export function isValidPrescriptionItemBounds(item: PrescriptionItemBoundsInput): boolean {
  if (!item.name.trim() || !hasValidSlots(item.slots)) return false;
  if (item.durationDays !== null && (!Number.isInteger(item.durationDays) || item.durationDays <= 0)) {
    return false;
  }
  if (item.totalQuantity !== null && (!Number.isFinite(item.totalQuantity) || item.totalQuantity <= 0)) {
    return false;
  }
  if (item.minIntervalText != null) {
    if (item.minIntervalText.trim().length < 1 || item.minIntervalText.length > 100) return false;
    if (item.slots.length !== 1 || item.slots[0] !== 'as_needed') return false;
  }
  return true;
}
