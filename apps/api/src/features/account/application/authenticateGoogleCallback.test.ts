import { describe, expect, it, vi } from 'vitest';
import type { PendingLogin } from '@src/shared/auth/application/ports.js';
import type { IdentityClaims } from '@src/shared/auth/domain/IdentityClaims.js';
import type { AuthenticateGoogleCallbackDeps } from './googleAuthPorts.js';
import { authenticateGoogleCallback } from './authenticateGoogleCallback.js';

const pending: PendingLogin = { state: 's', codeVerifier: 'v', nonce: 'n' };
const now = new Date('2026-12-01T10:00:00.000Z');

function createDeps(claims: IdentityClaims): AuthenticateGoogleCallbackDeps {
  return {
    googleOidc: { exchangeCode: vi.fn(async () => claims) },
    googleAccounts: { findOrLink: vi.fn(async () => ({ kind: 'matched' as const, accountId: 'acc-1' })) },
    sessions: { create: vi.fn(async () => ({ id: 'sess-1' })) },
    generateToken: () => 'csrf-1',
    now: () => now,
  };
}

describe('authenticateGoogleCallback', () => {
  it('đăng nhập và tạo phiên google khi Google sub hoặc email đã xác minh khớp', async () => {
    const deps = createDeps({
      subject: 'g-sub-1',
      email: ' Lan@Gmail.com ',
      emailVerified: true,
      name: 'Cô Lan',
      groups: [],
    });
    const result = await authenticateGoogleCallback(deps, new URLSearchParams('code=c&state=s'), pending);
    expect(deps.googleAccounts.findOrLink).toHaveBeenCalledWith({
      googleSubject: 'g-sub-1',
      emailNormalized: 'lan@gmail.com',
    });
    expect(deps.sessions.create).toHaveBeenCalledWith({
      accountId: 'acc-1',
      csrfToken: 'csrf-1',
      expiresAt: expect.any(Date),
      authMethod: 'google',
    });
    expect(result).toEqual({
      kind: 'logged_in',
      accountId: 'acc-1',
      session: { sessionId: 'sess-1', expiresAt: expect.any(Date) },
    });
  });

  it('từ chối khi email chưa xác minh hoặc thiếu email hợp lệ từ Google', async () => {
    const unverified = createDeps({
      subject: 'g-sub-1',
      email: 'lan@gmail.com',
      emailVerified: false,
      groups: [],
    });
    expect(await authenticateGoogleCallback(unverified, new URLSearchParams(), pending)).toEqual({
      kind: 'failed',
      reason: 'google_email_unverified',
    });
    expect(unverified.googleAccounts.findOrLink).not.toHaveBeenCalled();

    const invalidEmail = createDeps({
      subject: 'g-sub-1',
      email: 'not-email',
      emailVerified: true,
      groups: [],
    });
    expect(await authenticateGoogleCallback(invalidEmail, new URLSearchParams(), pending)).toEqual({
      kind: 'failed',
      reason: 'google_email_invalid',
    });
  });

  it('trả locked khi tài khoản khớp bị khoá và failed khi xung đột google_subject', async () => {
    const lockedDeps = createDeps({
      subject: 'g-sub-1',
      email: 'lan@gmail.com',
      emailVerified: true,
      groups: [],
    });
    vi.mocked(lockedDeps.googleAccounts.findOrLink).mockResolvedValue({ kind: 'locked' });
    expect(await authenticateGoogleCallback(lockedDeps, new URLSearchParams(), pending)).toEqual({
      kind: 'locked',
    });
    expect(lockedDeps.sessions.create).not.toHaveBeenCalled();

    const conflictDeps = createDeps({
      subject: 'g-sub-1',
      email: 'lan@gmail.com',
      emailVerified: true,
      groups: [],
    });
    vi.mocked(conflictDeps.googleAccounts.findOrLink).mockResolvedValue({ kind: 'conflict' });
    expect(await authenticateGoogleCallback(conflictDeps, new URLSearchParams(), pending)).toEqual({
      kind: 'failed',
      reason: 'google_subject_conflict',
    });
  });

  it('trả needs_signup kèm tên hiển thị dự phòng khi chưa có tài khoản', async () => {
    const deps = createDeps({
      subject: 'g-sub-new',
      email: 'Lan.Nguyen@Gmail.com',
      emailVerified: true,
      groups: [],
    });
    vi.mocked(deps.googleAccounts.findOrLink).mockResolvedValue({ kind: 'not_found' });
    expect(await authenticateGoogleCallback(deps, new URLSearchParams(), pending)).toEqual({
      kind: 'needs_signup',
      signup: {
        googleSubject: 'g-sub-new',
        email: 'lan.nguyen@gmail.com',
        displayName: 'lan.nguyen',
      },
    });
  });
});
