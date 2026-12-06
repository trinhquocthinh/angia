import { z } from 'zod';
import { healthProfileSchema } from './healthProfileSchema.js';

// Metadata chỉ dành cho danh sách của main; không trả ID tài khoản liên kết/lịch sử rút.
// hasLinkedAccount: SPEC-040 chỉ tạo được link cho hồ sơ chưa liên kết, ở mọi trạng thái đồng thuận.
export const profileListItemSchema = healthProfileSchema
  .extend({
    latestBloodPressure: z
      .object({
        systolic: z.number(),
        diastolic: z.number(),
        pulse: z.number().nullable(),
        measuredOn: z.iso.date(),
        measuredTime: z.string().nullable(),
      })
      .nullable(),
    latestBloodGlucose: z
      .object({
        value: z.number(),
        unit: z.enum(['mmol/L', 'mg/dL']),
        measuredOn: z.iso.date(),
        measuredTime: z.string().nullable(),
      })
      .nullable(),
    consentAction: z.enum(['attestation', 'self', 'invitation']).nullable(),
    hasLinkedAccount: z.boolean(),
    consentConfirmedByName: z.string().nullable(),
  })
  .meta({ id: 'ProfileListItem' });
export type ProfileListItem = z.infer<typeof profileListItemSchema>;
