import type { ProfileRequest } from '../application/ports';
import { ProfileRequestError } from '../application/ProfileRequestError';
import { detectOutOfRangeFields } from '../application/readInitialMeasurementDraft';

export function mapProfileSubmitError(
  cause: unknown,
  initialMeasurement: ProfileRequest['initialMeasurement'],
) {
  if (!(cause instanceof ProfileRequestError)) {
    return { error: cause instanceof Error ? cause.message : 'Không thể lưu hồ sơ. Vui lòng thử lại.' };
  }
  if (['ERR_PROFILE_ALREADY_LINKED', 'ERR_NOT_FOUND'].includes(cause.code ?? '')) {
    return { errors: { linkedAccountId: cause.message }, returnToStep1: true };
  }
  if (cause.code === 'ERR_OUT_OF_RANGE_UNCONFIRMED') {
    const fields = cause.fields.length > 0 ? cause.fields : detectOutOfRangeFields(initialMeasurement);
    return { outOfRange: fields.length > 0 ? fields : ['systolic'] };
  }
  if (cause.code === 'ERR_BP_INVALID') return { errors: { systolic: cause.message } };
  if (cause.code === 'ERR_GLUCOSE_UNIT_REQUIRED') return { errors: { glucoseUnit: cause.message } };
  return { error: cause.message };
}
