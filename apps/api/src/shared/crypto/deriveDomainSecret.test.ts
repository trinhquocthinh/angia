import { describe, expect, it } from 'vitest';
import { deriveDomainSecretKey, deriveDomainSecretString } from './deriveDomainSecret.js';

describe('Tách miền khóa HKDF-SHA256 (SPEC-088 / TC-961)', () => {
  it('TC-961: dẫn xuất khóa 32 byte khác nhau theo từng domain và khác secret gốc', () => {
    const rawSecret = 'super-secret-at-least-32-bytes-long-0001';
    const sessionKey = deriveDomainSecretKey(rawSecret, 'angia:session-cookie:v1');
    const oidcKey = deriveDomainSecretKey(rawSecret, 'angia:oidc-cookie:v1');
    const googleKey = deriveDomainSecretKey(rawSecret, 'angia:google-cookie:v1');
    const pushKey = deriveDomainSecretKey(rawSecret, 'angia:push-device-cookie:v1');
    const rateLimitKey = deriveDomainSecretKey(rawSecret, 'angia:rate-limit-key:v1');
    const regIpKey = deriveDomainSecretKey(rawSecret, 'angia:registration-ip:v1');

    const encodings = [sessionKey, oidcKey, googleKey, pushKey, rateLimitKey, regIpKey].map((buf) => {
      expect(buf).toHaveLength(32);
      return buf.toString('hex');
    });
    expect(new Set(encodings).size).toBe(6);
    expect(deriveDomainSecretString(rawSecret, 'angia:session-cookie:v1')).not.toBe(rawSecret);
    expect(deriveDomainSecretString(rawSecret, 'angia:session-cookie:v1')).toBe(
      sessionKey.toString('base64url'),
    );
  });
});
