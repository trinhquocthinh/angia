import { z } from 'zod';

export const createHouseholdRequestSchema = z
  .strictObject({
    birthYear: z.number().int().min(1900),
    name: z.string().trim().min(1).max(60),
    invitationToken: z.string().min(1).optional(),
  })
  .meta({ id: 'CreateHouseholdRequest' });

export type CreateHouseholdRequest = z.infer<typeof createHouseholdRequestSchema>;
