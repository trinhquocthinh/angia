import { checkRegistrationProof } from './checkRegistrationProof.js';
import { RegistrationProofRejected } from './RegistrationProofRejected.js';
import type { RegistrationSecurity } from './RegistrationSecurity.js';

export async function requireRegistrationProof(
  security: RegistrationSecurity | undefined,
  proof: unknown,
): Promise<void> {
  const code = await checkRegistrationProof(security, proof);
  if (code) throw new RegistrationProofRejected(code);
}
