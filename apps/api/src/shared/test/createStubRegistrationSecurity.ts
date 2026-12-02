import type { RegistrationSecurity } from '@src/shared/registration/application/RegistrationSecurity.js';

// Chỉ fixture kiểm các route khác; production luôn dùng PoW + quota database thật.
export function createStubRegistrationSecurity(): RegistrationSecurity {
  return {
    hashIp: () => '',
    blockCache: { get: () => null, block: () => {} },
    proof: {
      issue: () => Promise.reject(new Error('Challenge fixture chưa cấu hình')),
      verifyAndConsume: async () => true,
    },
  };
}
