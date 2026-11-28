// Icon 3D đất sét cho các buổi uống thuốc (Sáng, Trưa, Chiều, Tối, Khi cần) đồng bộ bảng màu AN GIA.
const SLOT_ICONS = {
  morning: '/images/slots/slot-morning-3d.svg',
  noon: '/images/slots/slot-noon-3d.svg',
  afternoon: '/images/slots/slot-afternoon-3d.svg',
  evening: '/images/slots/slot-evening-3d.svg',
  as_needed: '/images/slots/slot-as-needed-3d.svg',
} as const;

export type MedicationSlotIconKey = keyof typeof SLOT_ICONS;

const TONES: Record<MedicationSlotIconKey, string> = {
  morning: 'bg-warning-soft',
  noon: 'bg-warning-soft',
  afternoon: 'bg-warning-soft',
  evening: 'bg-surface-container',
  as_needed: 'bg-accent-soft',
};

export function SlotBadgeIcon({ slot }: { slot: MedicationSlotIconKey }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${TONES[slot]}`}
    >
      <img
        src={SLOT_ICONS[slot]}
        alt=""
        width={34}
        height={34}
        loading="lazy"
        decoding="async"
        className="profile-clay-icon"
      />
    </span>
  );
}
