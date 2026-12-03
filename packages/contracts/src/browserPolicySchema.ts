import { z } from 'zod';

export const browserPolicySchema = z
  .object({
    blockInspect: z.boolean(),
    gaMeasurementId: z
      .string()
      .regex(/^G-[A-Z0-9]{4,20}$/)
      .nullable(),
  })
  .meta({ id: 'BrowserPolicy' });
