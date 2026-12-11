import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import type { CookieSettings } from '@src/shared/auth/presentation/pendingLoginCookie.js';
import { deriveDomainSecretKey } from '@src/shared/crypto/deriveDomainSecret.js';

const COOKIE_NAME = 'angia_pending_invite';
const COOKIE_PATH = '/api/auth/google';
const COOKIE_CONTEXT = 'angia:pending-invite-cookie:v1';
const TTL_SECONDS = 15 * 60;
const TTL_MS = TTL_SECONDS * 1000;

type PendingInviteKind = 'family' | 'profile_link';
export interface PendingInvitePayload {
  kind: PendingInviteKind;
  token: string;
}

const payloadSchema = z.strictObject({
  purpose: z.literal('pending_invite'),
  exp: z.number().int().positive(),
  kind: z.enum(['family', 'profile_link']),
  token: z.string().min(1).max(2048),
});

function deriveKey(secret: string): Buffer {
  return deriveDomainSecretKey(secret, COOKIE_CONTEXT);
}

function sealPayload(secret: string, value: z.infer<typeof payloadSchema>): string {
  const key = deriveKey(secret);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(COOKIE_CONTEXT));
  const encoded = Buffer.concat([
    cipher.update(JSON.stringify(value), 'utf8'),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  return `v1.${Buffer.concat([iv, encoded]).toString('base64url')}`;
}

function openPayload(secret: string, raw: string): z.infer<typeof payloadSchema> | null {
  if (raw.length > 4096 || !/^v1\.[A-Za-z0-9_-]+$/.test(raw)) return null;
  try {
    const encoded = raw.slice(3);
    const data = Buffer.from(encoded, 'base64url');
    if (data.length < 29 || data.toString('base64url') !== encoded) return null;
    const decipher = createDecipheriv('aes-256-gcm', deriveKey(secret), data.subarray(0, 12));
    decipher.setAAD(Buffer.from(COOKIE_CONTEXT));
    decipher.setAuthTag(data.subarray(-16));
    const plain = Buffer.concat([decipher.update(data.subarray(12, -16)), decipher.final()]);
    const parsed = payloadSchema.safeParse(JSON.parse(plain.toString('utf8')));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function writePendingInviteCookie(
  c: Context,
  payload: PendingInvitePayload,
  settings: CookieSettings,
  now: () => Date = () => new Date(),
): void {
  const value = sealPayload(settings.secret, {
    purpose: 'pending_invite',
    exp: now().getTime() + TTL_MS,
    kind: payload.kind,
    token: payload.token,
  });
  setCookie(c, COOKIE_NAME, value, {
    path: COOKIE_PATH,
    httpOnly: true,
    secure: settings.secure,
    sameSite: 'Lax',
    maxAge: TTL_SECONDS,
  });
}

export function readPendingInviteCookie(
  c: Context,
  settings: CookieSettings,
  now: () => Date = () => new Date(),
): PendingInvitePayload | null {
  const raw = getCookie(c, COOKIE_NAME);
  if (!raw) return null;
  const parsed = openPayload(settings.secret, raw);
  if (!parsed || !(now().getTime() < parsed.exp)) return null;
  return { kind: parsed.kind, token: parsed.token };
}

export function clearPendingInviteCookie(c: Context, settings: CookieSettings): void {
  deleteCookie(c, COOKIE_NAME, { path: COOKIE_PATH, secure: settings.secure });
}
