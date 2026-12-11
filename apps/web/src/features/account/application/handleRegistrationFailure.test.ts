import { expect, it, vi } from 'vitest';
import {
  readPendingProfileLinkToken,
  setPendingProfileLinkToken,
} from '@src/features/profiles/application/pendingProfileLinkToken';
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

it('SPEC-060a: xóa profileLinkToken và gọi onClearInviteCookie khi gặp mã lời mời cũ/hết hạn', async () => {
  setPendingProfileLinkToken('v1.stale');
  const onClearInviteCookie = vi.fn(async () => undefined);
  await handleRegistrationFailure({
    result: { ok: false, code: 'ERR_NOT_FOUND' },
    invitationToken: undefined,
    profileLinkToken: 'v1.stale',
    onClearInviteCookie,
    allowedFields: ['displayName', 'ageConfirmed', 'legalAgreed'] as const,
    onFieldError: vi.fn(),
    onClosed: vi.fn(),
    onError: vi.fn(),
    onOutdatedLegal: vi.fn(async () => undefined),
  });
  expect(readPendingProfileLinkToken()).toBeNull();
  expect(onClearInviteCookie).toHaveBeenCalledOnce();
});
