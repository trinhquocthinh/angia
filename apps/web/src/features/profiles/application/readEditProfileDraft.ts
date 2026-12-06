import type { UpdateProfileRequest } from './ports';
import { readBirthYear } from './readBirthYear';
import { readBodyMetricsDraft } from './readBodyMetricsDraft';

export function readEditProfileDraft(
  birthYear: string,
  vitalsEnabled: boolean,
  currentYear: number,
  bodyMetrics?: { heightCm: string; weightKg: string },
) {
  const year = readBirthYear(birthYear, currentYear);
  const yearError = year === null ? 'Nhập năm sinh từ 1900 đến năm nay.' : null;
  const metrics = bodyMetrics
    ? readBodyMetricsDraft(bodyMetrics.heightCm, bodyMetrics.weightKg, 'edit')
    : { body: {}, errors: {} };
  const heightError = metrics.errors.heightCm ?? null;
  const weightError = metrics.errors.weightKg ?? null;
  if (year === null || metrics.body === null) {
    return { body: null, error: yearError, heightError, weightError };
  }
  const body: UpdateProfileRequest = {
    birthYear: year,
    vitalsEnabled,
    ...metrics.body,
  };
  return { body, error: null, heightError: null, weightError: null };
}
