import { useState } from 'react';
import type { HealthProfile } from '@src/features/profiles/application/ports';
import { profileShowsVitals } from '@src/features/profiles/application/profileShowsVitals';
import type { DocumentType } from './ports';
import { resolveUploadProfile } from './resolveUploadProfile';

/** Hồ sơ nhận ảnh và loại giấy tờ ở trang Tải lên; hồ sơ ẩn số đo (BR-049) thì bỏ chọn "số đo máy". */
export function useUploadProfileChoice(
  profiles: HealthProfile[],
  initialProfileId?: string,
  initialType?: DocumentType,
) {
  const [profileId, setProfileId] = useState<string | null>(initialProfileId ?? null);
  const [declaredType, setDeclaredType] = useState<DocumentType | null>(initialType ?? null);
  const ready = resolveUploadProfile(profiles, profileId);
  const selectedType =
    ready && !profileShowsVitals(ready) && declaredType === 'device_reading' ? null : declaredType;
  const chooseProfile = (id: string): DocumentType | null => {
    setProfileId(id);
    const next = profiles.find((profile) => profile.id === id);
    const shouldClear =
      (selectedType === null && declaredType !== null) ||
      Boolean(next && !profileShowsVitals(next) && declaredType === 'device_reading');
    if (shouldClear) {
      setDeclaredType(null);
      return null;
    }
    return selectedType;
  };
  return { ready, chooseProfile, selectedType, setDeclaredType };
}
