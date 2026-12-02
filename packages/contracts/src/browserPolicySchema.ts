import { z } from 'zod';

export const browserPolicySchema = z
  .object({
    blockInspect: z.boolean(),
  })
  .meta({ id: 'BrowserPolicy' });
