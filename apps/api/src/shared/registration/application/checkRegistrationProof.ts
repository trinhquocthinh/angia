import type { RegistrationSecurity } from './RegistrationSecurity.js';

export async function checkRegistrationProof(security: RegistrationSecurity | undefined, proof: unknown) {
  if (!security) return 'ERR_AUTH_UNAVAILABLE' as const;
  try {
    return (await security.proof.verifyAndConsume(proof)) ? null : ('ERR_FORBIDDEN' as const);
  } catch {
    return 'ERR_AUTH_UNAVAILABLE' as const;
  }
}
