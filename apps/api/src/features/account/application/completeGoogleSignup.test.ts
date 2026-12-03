import { describe, expect, it, vi } from 'vitest';
import type { CompleteGoogleSignupDeps } from './googleAuthPorts.js';
import { completeGoogleSignup } from './completeGoogleSignup.js';

const legal = {
  termsVersionId: '0199bc85-8918-7000-8000-000000000001',
  privacyVersionId: '0199bc85-8918-7000-8000-000000000002',
};

function createDeps(): CompleteGoogleSignupDeps {
  return {
    gate: { isOpen: vi.fn(async () => true) },
    legalVersions: { current: vi.fn(async () => legal) },
    invitationVerifier: { verify: vi.fn(async () => null) },
    googleAccounts: {
      register: vi.fn(async () => ({
        ok: true as const,
        account: { id: 'acc-g', displayName: 'Cô Lan', familyId: null },
      })),
    },
    sessions: { create: vi.fn(async () => ({ id: 'sess-g' })) },
    generateToken: () => 'csrf-g',
    now: () => new Date('2026-12-01T10:00:00.000Z'),
  };
}

describe('completeGoogleSignup', () => {
  it('tạo tài khoản mới và phiên google khi đủ điều kiện tuổi, pháp lý và công tắc mở', async () => {
    const deps = createDeps();
    const result = await completeGoogleSignup(
      deps,
      { googleSubject: 'g-sub', email: 'lan@gmail.com', displayName: 'Lan' },
      { displayName: ' Cô Lan ', ageConfirmed: true, legalAcceptance: legal },
    );
    expect(deps.googleAccounts.register).toHaveBeenCalledWith({
      googleSubject: 'g-sub',
      emailNormalized: 'lan@gmail.com',
      displayName: 'Cô Lan',
      invitationToken: undefined,
      legalAcceptance: legal,
    });
    expect(deps.sessions.create).toHaveBeenCalledWith({
      accountId: 'acc-g',
      csrfToken: 'csrf-g',
      expiresAt: expect.any(Date),
      authMethod: 'google',
    });
    expect(result).toEqual({
      ok: true,
      value: {
        account: { id: 'acc-g', displayName: 'Cô Lan', familyId: null },
        session: { sessionId: 'sess-g', csrfToken: 'csrf-g', expiresAt: expect.any(Date) },
      },
    });
  });

  it('từ chối khi chưa xác nhận trên 18 tuổi hoặc tên rỗng', async () => {
    const deps = createDeps();
    expect(
      await completeGoogleSignup(
        deps,
        { googleSubject: 'g-sub', email: 'lan@gmail.com', displayName: 'Lan' },
        { displayName: 'Lan', ageConfirmed: false, legalAcceptance: legal },
      ),
    ).toEqual({ ok: false, code: 'ERR_VALIDATION', details: { field: 'ageConfirmed' } });
    expect(
      await completeGoogleSignup(
        deps,
        { googleSubject: 'g-sub', email: 'lan@gmail.com', displayName: 'Lan' },
        { displayName: '   ', ageConfirmed: true, legalAcceptance: legal },
      ),
    ).toEqual({ ok: false, code: 'ERR_VALIDATION', details: { field: 'displayName' } });
    expect(deps.googleAccounts.register).not.toHaveBeenCalled();
  });

  it('chặn khi công tắc Mở đăng ký tắt mà không có lời mời; cho qua nếu có lời mời hợp lệ', async () => {
    const deps = createDeps();
    vi.mocked(deps.gate.isOpen).mockResolvedValue(false);
    expect(
      await completeGoogleSignup(
        deps,
        { googleSubject: 'g-sub', email: 'lan@gmail.com', displayName: 'Lan' },
        { displayName: 'Lan', ageConfirmed: true, legalAcceptance: legal },
      ),
    ).toEqual({ ok: false, code: 'ERR_REGISTRATION_CLOSED' });

    vi.mocked(deps.invitationVerifier.verify).mockResolvedValue({
      kind: 'join_family',
      familyId: 'fam-1',
      role: 'member',
    });
    const allowed = await completeGoogleSignup(
      deps,
      { googleSubject: 'g-sub', email: 'lan@gmail.com', displayName: 'Lan' },
      { displayName: 'Lan', ageConfirmed: true, invitationToken: 'tok-1', legalAcceptance: legal },
    );
    expect(allowed.ok).toBe(true);
  });

  it('trả ERR_NOT_FOUND khi invitationToken không hợp lệ và ERR_LEGAL_VERSION_OUTDATED khi sai phiên bản pháp lý', async () => {
    const deps = createDeps();
    expect(
      await completeGoogleSignup(
        deps,
        { googleSubject: 'g-sub', email: 'lan@gmail.com', displayName: 'Lan' },
        { displayName: 'Lan', ageConfirmed: true, invitationToken: 'bad', legalAcceptance: legal },
      ),
    ).toEqual({ ok: false, code: 'ERR_NOT_FOUND' });

    const outdated = await completeGoogleSignup(
      deps,
      { googleSubject: 'g-sub', email: 'lan@gmail.com', displayName: 'Lan' },
      {
        displayName: 'Lan',
        ageConfirmed: true,
        legalAcceptance: { ...legal, termsVersionId: '0199bc85-8918-7000-8000-000000000099' },
      },
    );
    expect(outdated).toEqual({
      ok: false,
      code: 'ERR_LEGAL_VERSION_OUTDATED',
      details: { current: legal },
    });
  });
});
