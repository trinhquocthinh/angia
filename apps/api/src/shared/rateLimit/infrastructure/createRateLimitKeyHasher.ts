import { createHmac } from 'node:crypto';
import { deriveDomainSecretKey } from '@src/shared/crypto/deriveDomainSecret.js';
import type { KeyHasher } from '../application/ports.js';

const RATE_LIMIT_KEY_INFO = 'angia:rate-limit-key:v1';

export function createRateLimitKeyHasher(secret: string): KeyHasher {
  const derivedKey = deriveDomainSecretKey(secret, RATE_LIMIT_KEY_INFO);
  return (kind, key) => {
    const part = typeof key === 'string' ? key : JSON.stringify([key.ip, key.username.toLowerCase()]);
    return createHmac('sha256', derivedKey).update(`${kind}:${part}`).digest('hex');
  };
}
