import { z } from 'zod';

const familyRoleSchema = z.enum(['main', 'member']);

// Tài khoản dưới góc nhìn Quản trị hệ thống: không kèm liên kết hồ sơ sức khỏe (BR-003).
// familyId/role null = tài khoản chờ gán nhóm.
export const accountSchema = z
  .object({
    id: z.uuid(),
    displayName: z.string(),
    isSystemAdmin: z.boolean(),
    familyId: z.uuid().nullable(),
    role: familyRoleSchema.nullable(),
  })
  .meta({ id: 'Account' });

export type Account = z.infer<typeof accountSchema>;
