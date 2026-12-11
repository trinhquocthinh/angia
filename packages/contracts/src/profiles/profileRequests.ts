import { z } from 'zod';
import { bodyMetricsSchema, initialMeasurementSchema } from './profileHealthInputSchemas.js';
import { consentConfirmationSchema } from './consentConfirmationSchema.js';

// Giới hạn năm hiện tại do use case kiểm tra bằng đồng hồ Việt Nam tại thời điểm request.
export const createHealthProfileRequestSchema = z
  .object({
    displayName: z.string().trim().min(1).max(60),
    birthYear: z.number().int().min(1900),
    linkedAccountId: z.uuid().optional(),
    assignCreatorAsRecipient: z.boolean().optional(),
    consent: consentConfirmationSchema.optional(),
    ...bodyMetricsSchema.shape,
    initialMeasurement: initialMeasurementSchema.optional(),
  })
  .meta({ id: 'CreateHealthProfileRequest' });
export type CreateHealthProfileRequest = z.infer<typeof createHealthProfileRequestSchema>;

export const updateHealthProfileRequestSchema = z
  .object({
    birthYear: z.number().int().min(1900).optional(),
    vitalsEnabled: z.boolean().optional(),
    ...bodyMetricsSchema.shape,
  })
  .refine((input) => Object.values(input).some((value) => value !== undefined), {
    message: 'Cần cung cấp năm sinh, chỉ số cơ thể hoặc lựa chọn theo dõi huyết áp, đường huyết.',
  })
  .meta({ id: 'UpdateHealthProfileRequest' });
export type UpdateHealthProfileRequest = z.infer<typeof updateHealthProfileRequestSchema>;

export const confirmConsentRequestSchema = z
  .object({ confirmedBy: z.enum(['self', 'guardian']) })
  .meta({ id: 'ConfirmConsentRequest' });
export type ConfirmConsentRequest = z.infer<typeof confirmConsentRequestSchema>;

// SPEC-007: không trim — server so chính xác (sau NFC) với tên hồ sơ.
export const deleteHealthProfileRequestSchema = z
  .object({ confirmName: z.string().min(1).max(60) })
  .meta({ id: 'DeleteHealthProfileRequest' });
export type DeleteHealthProfileRequest = z.infer<typeof deleteHealthProfileRequestSchema>;
