import { describe, expect, it, vi } from 'vitest';
import { completeOnboarding } from './completeOnboarding.js';

describe('Hoàn tất tour', () => {
  it('TC-865: chưa có nhà thì từ chối và không ghi mốc', async () => {
    const repository = { completeOnboarding: vi.fn() };
    expect(
      await completeOnboarding({ repository, accountId: 'a1', familyId: null, now: new Date() }),
    ).toEqual({ ok: false, code: 'ERR_FORBIDDEN' });
    expect(repository.completeOnboarding).not.toHaveBeenCalled();
  });

  it('TC-865: đã có nhà thì ghi mốc theo tài khoản và thời điểm', async () => {
    const repository = { completeOnboarding: vi.fn().mockResolvedValue(undefined) };
    const now = new Date('2026-11-01T00:00:00.000Z');
    expect(await completeOnboarding({ repository, accountId: 'a1', familyId: 'f1', now })).toEqual({
      ok: true,
    });
    expect(repository.completeOnboarding).toHaveBeenCalledExactlyOnceWith('a1', now);
  });
});
