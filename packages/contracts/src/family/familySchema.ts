import { z } from 'zod';

// Nhóm gia đình (Tech Spec §4 /api/admin/families).
export const familySchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    createdAt: z.iso.datetime({ offset: true }),
  })
  .meta({ id: 'Family' });

export type Family = z.infer<typeof familySchema>;
