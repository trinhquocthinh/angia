import type { RateLimitPolicy } from './RateLimitPolicy.js';

export const rateLimitPolicies = {
  login_failed_ip: { kind: 'login_failed_ip', limit: 30, windowMs: 900_000 },
  invitation_create: { kind: 'invitation_create', limit: 20, windowMs: 86_400_000 },
  invitation_accept_invalid: { kind: 'invitation_accept_invalid', limit: 20, windowMs: 3_600_000 },
  invitation_inspect: { kind: 'invitation_inspect', limit: 30, windowMs: 3_600_000 },
  data_export_request: { kind: 'data_export_request', limit: 3, windowMs: 86_400_000 },
  password_reset_request_ip: { kind: 'password_reset_request_ip', limit: 3, windowMs: 3_600_000 },
  password_reset_request_email: { kind: 'password_reset_request_email', limit: 3, windowMs: 3_600_000 },
  email_verification_send: { kind: 'email_verification_send', limit: 3, windowMs: 3_600_000 },
  register: { kind: 'register_attempt', limit: 10, windowMs: 300_000 },
  register_challenge: { kind: 'register_challenge', limit: 10, windowMs: 300_000 },
  login_failed: { kind: 'login_failed', limit: 10, windowMs: 900_000 },
} as const satisfies Record<string, RateLimitPolicy>;
