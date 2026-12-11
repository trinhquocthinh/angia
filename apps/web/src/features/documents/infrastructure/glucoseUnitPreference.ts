export type RememberedGlucoseUnit = 'mmol/L' | 'mg/dL' | '';

const storageKey = (familyId: string, profileId: string) => `angia-glucose-unit:${familyId}:${profileId}`;

export function readGlucoseUnitPreference(familyId: string, profileId: string): RememberedGlucoseUnit {
  if (!familyId || !profileId) return '';
  try {
    const value = localStorage.getItem(storageKey(familyId, profileId));
    return value === 'mmol/L' || value === 'mg/dL' ? value : '';
  } catch {
    return '';
  }
}

export function writeGlucoseUnitPreference(
  familyId: string,
  profileId: string,
  unit: 'mmol/L' | 'mg/dL',
): void {
  if (!familyId || !profileId) return;
  try {
    localStorage.setItem(storageKey(familyId, profileId), unit);
  } catch {
    // Bỏ qua khi trình duyệt chặn localStorage (chế độ riêng tư / đầy bộ nhớ).
  }
}
