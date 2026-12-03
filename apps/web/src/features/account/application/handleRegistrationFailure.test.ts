import { expect, it, vi } from 'vitest';
import { handleRegistrationFailure } from './handleRegistrationFailure';

it('gọi onClosed khi ERR_REGISTRATION_CLOSED và onFieldError khi field hợp lệ', async () => {
  const onClosed = vi.fn();
  const onFieldError = vi.fn();
  const onError = vi.fn();
  const onOutdatedLegal = vi.fn(async () => undefined);

  await handleRegistrationFailure({
    result: { ok: false, code: 'ERR_REGISTRATION_CLOSED' },
    invitationToken: undefined,
    allowedFields: ['displayName', 'ageConfirmed', 'legalAgreed'] as const,
    onFieldError,
    onClosed,
    onError,
    onOutdatedLegal,
  });
  expect(onClosed).toHaveBeenCalledOnce();
  expect(onError).not.toHaveBeenCalled();

  await handleRegistrationFailure({
    result: { ok: false, code: 'ERR_VALIDATION', field: 'ageConfirmed' },
    invitationToken: undefined,
    allowedFields: ['displayName', 'ageConfirmed', 'legalAgreed'] as const,
    onFieldError,
    onClosed,
    onError,
    onOutdatedLegal,
  });
  expect(onFieldError).toHaveBeenCalledWith('ageConfirmed', 'Dữ liệu gửi lên không đúng định dạng quy định.');
});
