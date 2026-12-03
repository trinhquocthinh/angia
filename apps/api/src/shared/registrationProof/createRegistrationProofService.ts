import { createHash, randomBytes } from 'node:crypto';
import { registrationProofChallengeSchema, registrationProofSchema } from '@angia/contracts';
import { createChallenge, verifySolution } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/sha';

interface RegistrationProofOptions {
  secret: string;
  now?: () => Date;
  consume: (jtiHash: string, expiresAt: Date) => Promise<boolean>;
}

export function createRegistrationProofService({
  secret,
  now = () => new Date(),
  consume,
}: RegistrationProofOptions) {
  if (typeof secret !== 'string' || secret.length < 32) {
    throw new Error('Registration proof secret must have at least 32 characters');
  }

  return {
    async issue() {
      const challenge = await createChallenge({
        algorithm: 'SHA-256',
        cost: 1,
        keyLength: 32,
        keyPrefix: '000',
        deriveKey,
        hmacSignatureSecret: secret,
        expiresAt: new Date(now().getTime() + 120_000),
        data: { purpose: 'register', jti: randomBytes(16).toString('hex') },
      });
      return registrationProofChallengeSchema.parse(challenge);
    },

    async verifyAndConsume(proof: unknown): Promise<boolean> {
      const parsed = registrationProofSchema.safeParse(proof);
      if (!parsed.success) return false;
      const { challenge, solution } = parsed.data;
      const { expiresAt, data } = challenge.parameters;
      const remaining = expiresAt * 1000 - now().getTime();
      if (remaining <= 0 || remaining > 120_000) return false;

      const result = await verifySolution({
        challenge,
        solution: { counter: solution.counter, derivedKey: solution.derivedKey },
        deriveKey,
        hmacSignatureSecret: secret,
      });
      if (!result.verified) return false;
      const jtiHash = createHash('sha256').update(data.jti).digest('hex');
      return consume(jtiHash, new Date(expiresAt * 1000));
    },
  };
}
