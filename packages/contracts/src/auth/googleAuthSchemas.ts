import { z } from 'zod';

export const googlePendingSignupResponseSchema = z
  .object({
    email: z.email(),
    displayName: z.string(),
  })
  .meta({ id: 'GooglePendingSignupResponse' });

export type GooglePendingSignupResponse = z.infer<typeof googlePendingSignupResponseSchema>;

export const completeGoogleSignupRequestSchema = z
  .object({
    displayName: z.string().min(1).max(80),
    ageConfirmed: z.boolean(),
    invitationToken: z.string().min(1).max(512).optional(),
    legalAcceptance: z.object({ termsVersionId: z.uuid(), privacyVersionId: z.uuid() }),
  })
  .meta({ id: 'CompleteGoogleSignupRequest' });

export type CompleteGoogleSignupRequest = z.infer<typeof completeGoogleSignupRequestSchema>;

export const completeGoogleSignupResponseSchema = z
  .object({
    account: z.object({
      id: z.uuid(),
      displayName: z.string(),
      familyId: z.uuid().nullable(),
    }),
    session: z.object({ csrfToken: z.string(), expiresAt: z.iso.datetime() }),
  })
  .meta({ id: 'CompleteGoogleSignupResponse' });

export type CompleteGoogleSignupResponse = z.infer<typeof completeGoogleSignupResponseSchema>;
