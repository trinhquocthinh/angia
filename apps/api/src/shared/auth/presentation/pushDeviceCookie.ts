import type { Context } from 'hono';
import { deleteCookie, getSignedCookie, setSignedCookie } from 'hono/cookie';
import { deriveDomainSecretString } from '@src/shared/crypto/deriveDomainSecret.js';
import type { CookieSettings } from './pendingLoginCookie.js';

const NAME = 'angia_push_device';
const PUSH_COOKIE_INFO = 'angia:push-device-cookie:v1';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Chỉ nhận diện thiết bị; cookie dùng khóa dẫn xuất HKDF riêng và không xác thực hay gia hạn phiên.
export async function readPushDevice(c: Context, settings: CookieSettings): Promise<string | null> {
  const key = deriveDomainSecretString(settings.secret, PUSH_COOKIE_INFO);
  const id = await getSignedCookie(c, key, NAME);
  return id && UUID.test(id) ? id : null;
}

export async function writePushDevice(c: Context, id: string, settings: CookieSettings): Promise<void> {
  const key = deriveDomainSecretString(settings.secret, PUSH_COOKIE_INFO);
  await setSignedCookie(c, NAME, id, key, {
    path: '/api',
    httpOnly: true,
    secure: settings.secure,
    sameSite: 'Lax',
    maxAge: 365 * 86400,
  });
}

export function clearPushDevice(c: Context, settings: CookieSettings): void {
  deleteCookie(c, NAME, { path: '/api', secure: settings.secure });
}
