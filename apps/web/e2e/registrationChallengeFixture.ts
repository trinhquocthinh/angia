import { randomBytes } from 'node:crypto';
import { createChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/sha';

export function registrationChallengeFixture() {
  return createChallenge({
    algorithm: 'SHA-256',
    cost: 1,
    keyLength: 32,
    keyPrefix: '000',
    deriveKey,
    hmacSignatureSecret: 'browser-fixture-registration-secret-32',
    expiresAt: new Date(Date.now() + 120_000),
    data: { purpose: 'register', jti: randomBytes(16).toString('hex') },
  });
}
