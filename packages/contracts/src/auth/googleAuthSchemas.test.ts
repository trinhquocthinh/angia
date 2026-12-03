import { describe, expect, it } from 'vitest';
import {
  completeGoogleSignupRequestSchema,
  completeGoogleSignupResponseSchema,
  googlePendingSignupResponseSchema,
} from './googleAuthSchemas.js';
import { meContextResponseSchema } from './meContextResponseSchema.js';

const validUuid = '0199bc85-8918-7000-8000-000000000001';

describe('Hợp đồng Google Auth', () => {
  it('googlePendingSignupResponseSchema nhận email và displayName hợp lệ', () => {
    expect(
      googlePendingSignupResponseSchema.parse({ email: 'lan@gmail.com', displayName: 'Cô Lan' }),
    ).toEqual({
      email: 'lan@gmail.com',
      displayName: 'Cô Lan',
    });
    expect(
      googlePendingSignupResponseSchema.safeParse({ email: 'not-an-email', displayName: 'Lan' }).success,
    ).toBe(false);
  });

  it('completeGoogleSignupRequestSchema kiểm tra hình dạng request hoàn tất đăng ký Google', () => {
    const valid = {
      displayName: 'Cô Lan',
      ageConfirmed: true,
      legalAcceptance: { termsVersionId: validUuid, privacyVersionId: validUuid },
    };
    expect(completeGoogleSignupRequestSchema.parse(valid)).toEqual(valid);
    expect(
      completeGoogleSignupRequestSchema.parse({ ...valid, invitationToken: 'tok_123' }).invitationToken,
    ).toBe('tok_123');
    expect(completeGoogleSignupRequestSchema.safeParse({ ...valid, displayName: '' }).success).toBe(false);
    expect(
      completeGoogleSignupRequestSchema.safeParse({ ...valid, displayName: 'a'.repeat(81) }).success,
    ).toBe(false);
    expect(completeGoogleSignupRequestSchema.safeParse({ ...valid, invitationToken: '' }).success).toBe(
      false,
    );
  });

  it('completeGoogleSignupResponseSchema và meContextResponseSchema hỗ trợ authMethod google', () => {
    expect(
      completeGoogleSignupResponseSchema.parse({
        account: { id: validUuid, displayName: 'Cô Lan', familyId: null },
        session: { csrfToken: 'csrf', expiresAt: '2026-12-01T10:00:00.000Z' },
      }),
    ).toBeDefined();
    expect(
      meContextResponseSchema.parse({
        account: { id: validUuid, displayName: 'Cô Lan', isSystemAdmin: false, healthProfileId: null },
        family: null,
        role: null,
        csrfToken: 'csrf',
        authMethod: 'google',
        hasLocalCredential: false,
        emailStatus: { email: 'lan@gmail.com', emailVerified: true, pendingEmail: null },
        onboardingCompletedAt: null,
        features: { redactionSuggestions: false, localEnrollmentEnabled: false },
      }).authMethod,
    ).toBe('google');
  });
});
