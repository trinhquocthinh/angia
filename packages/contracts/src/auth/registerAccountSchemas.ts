import { z } from 'zod';
import { registrationProofSchema } from './registrationProofSchemas.js';

// Chỉ kiểm hình dạng; domain chịu trách nhiệm quy tắc đăng ký và details.field.
export const registerAccountRequestSchema = z
  .object({
    username: z.string(),
    password: z.string(),
    displayName: z.string(),
    email: z.string().nullish(),
    ageConfirmed: z.boolean(),
    legalAcceptance: z.object({ termsVersionId: z.uuid(), privacyVersionId: z.uuid() }),
    invitationToken: z.string().optional(),
    profileLinkToken: z.string().min(1).max(2048).optional(),
    registrationProof: registrationProofSchema.optional(),
  })
  .meta({ id: 'RegisterAccountRequest' });

export const registerAccountResponseSchema = z
  .object({
    account: z.object({
      id: z.uuid(),
      username: z.string(),
      displayName: z.string(),
      familyId: z.uuid().nullable(),
    }),
    session: z.object({ csrfToken: z.string(), expiresAt: z.iso.datetime() }),
  })
  .meta({ id: 'RegisterAccountResponse' });
