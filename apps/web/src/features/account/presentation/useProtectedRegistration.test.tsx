import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { RegistrationRequest } from '../application/ports';
import { useProtectedRegistration } from './useProtectedRegistration';
it('gọi thẳng hàm gửi khi chưa có proof vẫn không gửi dữ liệu đăng ký', async () => {
  const send = vi.fn();
  let protectedForm!: ReturnType<typeof useProtectedRegistration>;
  function Probe() {
    protectedForm = useProtectedRegistration(send);
    return null;
  }
  renderToStaticMarkup(<Probe />);
  expect(protectedForm.ready).toBe(false);
  expect(await protectedForm.send({} as RegistrationRequest)).toMatchObject({ ok: false });
  expect(send).not.toHaveBeenCalled();
});
it('chỉ gửi counter và derivedKey, bỏ thời gian tùy chọn từ worker', async () => {
  const { RegistrationProofSession } = await import('@src/shared/registrationProof/RegistrationProofSession');
  const proof = {
    challenge: {
      parameters: {
        algorithm: 'SHA-256' as const,
        nonce: 'a'.repeat(32),
        salt: 'b'.repeat(32),
        cost: 1 as const,
        keyLength: 32 as const,
        keyPrefix: '000' as const,
        expiresAt: Math.floor(Date.now() / 1000) + 120,
        data: { purpose: 'register' as const, jti: 'c'.repeat(32) },
      },
      signature: 'd'.repeat(64),
    },
    solution: { counter: 7, derivedKey: 'e'.repeat(64), time: undefined },
  };
  const take = vi.spyOn(RegistrationProofSession.prototype, 'take').mockReturnValue(proof);
  try {
    const submit = vi.fn().mockResolvedValue({ ok: false, code: 'NETWORK' });
    let protectedForm!: ReturnType<typeof useProtectedRegistration>;
    function Probe() {
      protectedForm = useProtectedRegistration(submit);
      return null;
    }
    renderToStaticMarkup(<Probe />);
    await protectedForm.send({} as RegistrationRequest);
    expect(submit.mock.calls[0]![0]).toEqual({
      registrationProof: {
        challenge: proof.challenge,
        solution: { counter: 7, derivedKey: 'e'.repeat(64) },
      },
    });
    expect(submit.mock.calls[0]![0].registrationProof.solution).not.toHaveProperty('time');
  } finally {
    take.mockRestore();
  }
});
