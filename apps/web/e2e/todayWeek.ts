import type { DoseWeek, DoseWeekSlot } from '@angia/contracts';

type Profile = { id: string; displayName: string; birthYear: number | null };
const morningId = '00000000-0000-4000-8000-000000000001';
const eveningId = '00000000-0000-4000-8000-000000000006';
const otherId = '00000000-0000-4000-8000-000000000007';

function slot(date: string, reminderId: string | null, evening = false): DoseWeekSlot {
  return {
    reminderId,
    slot: evening ? 'evening' : 'morning',
    scheduledAt: `${date}T${evening ? '11' : '00'}:00:00Z`,
    medications: [{ name: 'Thuốc trong lời nhắc', strength: null, quantityPerDose: null, doseUnit: null }],
    confirmation: null,
    canConfirm: reminderId !== null,
    canUndo: false,
  };
}

export function createTodayWeek(profiles: Profile[], today = '2026-11-11'): DoseWeek {
  const current = new Date(`${today}T00:00:00Z`);
  const monday = new Date(current);
  monday.setUTCDate(current.getUTCDate() - ((current.getUTCDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setUTCDate(monday.getUTCDate() + index);
    const iso = date.toISOString().slice(0, 10);
    const isToday = iso === today;
    const tomorrow = new Date(current);
    tomorrow.setUTCDate(current.getUTCDate() + 1);
    const hasDoses = isToday || iso === tomorrow.toISOString().slice(0, 10);
    return {
      date: iso,
      profiles: hasDoses
        ? profiles.map((profile, profileIndex) => ({
            profileId: profile.id,
            displayName: profile.displayName,
            birthYear: profile.birthYear,
            slots: isToday
              ? profileIndex === 0
                ? [slot(iso, morningId), slot(iso, eveningId, true)]
                : [slot(iso, otherId)]
              : [slot(iso, null)],
          }))
        : [],
    };
  });
  return { from: days[0]!.date, to: days[6]!.date, today, days };
}
