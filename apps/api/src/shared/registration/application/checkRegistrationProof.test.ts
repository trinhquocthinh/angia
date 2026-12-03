import { expect, it } from 'vitest';
import { createStubRegistrationSecurity } from '@src/shared/test/createStubRegistrationSecurity.js';
import { checkRegistrationProof } from './checkRegistrationProof.js';
import { requireRegistrationProof } from './requireRegistrationProof.js';

it('thiếu guard hoặc kho proof lỗi phải chặn đăng ký', async () => {
  expect(await checkRegistrationProof(undefined, undefined)).toBe('ERR_AUTH_UNAVAILABLE');
  const security = createStubRegistrationSecurity();
  security.proof.verifyAndConsume = async () => {
    throw new Error('store');
  };
  expect(await checkRegistrationProof(security, {})).toBe('ERR_AUTH_UNAVAILABLE');
});
it('proof sai trả 403, proof hợp lệ cho đi tiếp', async () => {
  const security = createStubRegistrationSecurity();
  await expect(requireRegistrationProof(security, {})).resolves.toBeUndefined();
  security.proof.verifyAndConsume = async () => false;
  await expect(requireRegistrationProof(security, {})).rejects.toMatchObject({ code: 'ERR_FORBIDDEN' });
});
