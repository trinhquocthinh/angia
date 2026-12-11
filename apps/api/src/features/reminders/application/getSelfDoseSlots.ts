import type { DoseSlotRepository, ReadDoseSlotOutcome } from './ports.js';

// SPEC-042/SPEC-025: tài khoản liên kết đọc khung giờ nhắc của hồ sơ mình qua withSelfScope.
export function getSelfDoseSlots(
  repository: DoseSlotRepository,
  familyId: string,
  profileId: string,
): Promise<ReadDoseSlotOutcome> {
  if (!repository.withSelf) return Promise.resolve({ ok: false, code: 'ERR_NOT_FOUND' });
  return repository.withSelf({ familyId, profileId }, async (store) => {
    const profile = await store.findProfile(profileId);
    if (!profile) return { ok: false, code: 'ERR_NOT_FOUND' };
    if (profile.consentStatus !== 'confirmed') return { ok: false, code: 'ERR_CONSENT_REQUIRED' };
    return { ok: true, value: await store.listSlots(profileId) };
  });
}
