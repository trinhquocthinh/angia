import { useState } from 'react';
import { currentVietnamYear } from '../application/currentVietnamYear';
import type { HealthProfile, UpdateProfileRequest } from '../application/ports';
import { readEditProfileDraft } from '../application/readEditProfileDraft';

export function useEditProfileForm(
  profile: HealthProfile,
  save: (body: UpdateProfileRequest) => Promise<boolean>,
  onClose: () => void,
) {
  const canEditBodyMetrics = profile.consentStatus === 'confirmed';
  const [birthYear, setBirthYear] = useState(profile.birthYear?.toString() ?? '');
  const [vitalsEnabled, setVitalsEnabled] = useState(profile.vitalsEnabled === true);
  const [heightCm, setHeightCm] = useState(profile.heightCm != null ? String(profile.heightCm) : '');
  const [weightKg, setWeightKg] = useState(profile.weightKg != null ? String(profile.weightKg) : '');
  const [yearError, setYearError] = useState<string | null>(null);
  const [heightError, setHeightError] = useState<string | null>(null);
  const [weightError, setWeightError] = useState<string | null>(null);

  const submit = async () => {
    const draft = readEditProfileDraft(
      birthYear,
      vitalsEnabled,
      currentVietnamYear(),
      canEditBodyMetrics ? { heightCm, weightKg } : undefined,
    );
    setYearError(draft.error);
    setHeightError(draft.heightError);
    setWeightError(draft.weightError);
    if (draft.body && (await save(draft.body))) onClose();
  };

  return {
    birthYear,
    vitalsEnabled,
    heightCm,
    weightKg,
    canEditBodyMetrics,
    yearError,
    heightError,
    weightError,
    onBirthYearChange: setBirthYear,
    onVitalsChange: setVitalsEnabled,
    onHeightChange: setHeightCm,
    onWeightChange: setWeightKg,
    onSubmit: () => void submit(),
  };
}
