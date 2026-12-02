import { z } from 'zod';

const hex = (length: number) =>
  z
    .string()
    .length(length)
    .regex(/^[0-9a-f]+$/);

export const registrationProofChallengeSchema = z
  .strictObject({
    parameters: z.strictObject({
      algorithm: z.literal('SHA-256'),
      nonce: hex(32),
      salt: hex(32),
      cost: z.literal(1),
      keyLength: z.literal(32),
      keyPrefix: z.literal('000'),
      expiresAt: z
        .number()
        .int()
        .positive()
        .max(Number.MAX_SAFE_INTEGER / 1000),
      data: z.strictObject({ purpose: z.literal('register'), jti: hex(32) }),
    }),
    signature: hex(64),
  })
  .meta({ id: 'RegistrationProofChallenge' });

export const registrationProofSchema = z
  .strictObject({
    challenge: registrationProofChallengeSchema,
    solution: z.strictObject({
      counter: z.number().int().min(0).max(0xffff_ffff),
      derivedKey: hex(64),
      time: z.number().finite().min(0).max(120_000).optional(),
    }),
  })
  .meta({ id: 'RegistrationProof' });

export type RegistrationProofChallenge = z.infer<typeof registrationProofChallengeSchema>;
export type RegistrationProof = z.infer<typeof registrationProofSchema>;
