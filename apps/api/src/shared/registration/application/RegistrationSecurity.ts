import type { RegistrationProofChallenge } from '@angia/contracts';
import type { RegistrationBlockCache } from './RegistrationBlockCache.js';

export interface RegistrationSecurity {
  hashIp(ip: string): string;
  blockCache: RegistrationBlockCache;
  proof: {
    issue(): Promise<RegistrationProofChallenge>;
    verifyAndConsume(proof: unknown): Promise<boolean>;
  };
}
