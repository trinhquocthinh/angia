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
    profileLinkToken: z.string().min(1).max(2048).optional(),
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

export const pendingInviteKindSchema = z.enum(['family', 'profile_link']);
export const pendingInviteRequestSchema = z
  .strictObject({
    kind: pendingInviteKindSchema,
    token: z.string().min(1).max(2048),
  })
  .meta({ id: 'PendingInviteRequest' });
export type PendingInviteRequest = z.infer<typeof pendingInviteRequestSchema>;

export const pendingInviteResponseSchema = z
  .object({
    pending: z
      .object({
        kind: pendingInviteKindSchema,
        token: z.string(),
      })
      .nullable(),
  })
  .meta({ id: 'PendingInviteResponse' });
export type PendingInviteResponse = z.infer<typeof pendingInviteResponseSchema>;
