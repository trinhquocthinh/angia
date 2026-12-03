import { hkdfSync } from 'node:crypto';

const DOMAIN_SECRET_SALT = 'angia:domain-secret:salt:v1';

// Dẫn xuất khóa 32 byte tách miền từ secret cấu hình (SPEC-088 / TC-961).
export function deriveDomainSecretKey(secret: string, info: string): Buffer {
  return Buffer.from(hkdfSync('sha256', secret, DOMAIN_SECRET_SALT, info, 32));
}

export function deriveDomainSecretString(secret: string, info: string): string {
  return deriveDomainSecretKey(secret, info).toString('base64url');
}
