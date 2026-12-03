import type { Context } from 'hono';
import { deleteCookie, getSignedCookie, setSignedCookie } from 'hono/cookie';
import { deriveDomainSecretString } from '@src/shared/crypto/deriveDomainSecret.js';
import type { CookieSettings } from './pendingLoginCookie.js';

const COOKIE_PATH = '/';
const SESSION_COOKIE_INFO = 'angia:session-cookie:v1';

function sessionCookieName(secure: boolean): '__Host-angia_session' | 'angia_session' {
  return secure ? '__Host-angia_session' : 'angia_session';
}

function deriveSessionCookieSecret(secret: string): string {
  return deriveDomainSecretString(secret, SESSION_COOKIE_INFO);
}

// Trình duyệt chỉ giữ id phiên đã ký (SPEC-088): HTTPS dùng __Host-angia_session, HttpOnly, SameSite=Lax, Path=/.
export async function writeSessionCookie(
  c: Context,
  session: { sessionId: string; expiresAt: Date },
  settings: CookieSettings,
): Promise<void> {
  await setSignedCookie(
    c,
    sessionCookieName(settings.secure),
    session.sessionId,
    deriveSessionCookieSecret(settings.secret),
    {
      path: COOKIE_PATH,
      httpOnly: true,
      secure: settings.secure,
      sameSite: 'Lax',
      expires: session.expiresAt,
    },
  );
}

// Chỉ đọc đúng tên cookie theo chế độ secure (ngăn cookie-tossing từ tiền tố thường); trả null nếu hỏng chữ ký.
export async function readSessionId(c: Context, settings: CookieSettings): Promise<string | null> {
  const value = await getSignedCookie(
    c,
    deriveSessionCookieSecret(settings.secret),
    sessionCookieName(settings.secure),
  );
  return value || null;
}

export function clearSessionCookie(c: Context, settings: CookieSettings): void {
  deleteCookie(c, sessionCookieName(settings.secure), { path: COOKIE_PATH, secure: settings.secure });
  if (settings.secure) {
    deleteCookie(c, 'angia_session', { path: COOKIE_PATH, secure: true });
  }
}
