import type { Context } from 'hono';
import { deleteCookie, getSignedCookie, setSignedCookie } from 'hono/cookie';
import { z } from 'zod';
import type { PendingLogin } from '@src/shared/auth/application/ports.js';
import type { CookieSettings } from '@src/shared/auth/presentation/pendingLoginCookie.js';
import { deriveDomainSecretString } from '@src/shared/crypto/deriveDomainSecret.js';
import type { PendingGoogleSignup } from '../application/googleAuthPorts.js';

const OIDC_COOKIE = 'angia_google_oidc';
const SIGNUP_COOKIE = 'angia_google_signup';
const COOKIE_PATH = '/api/auth/google';
const GOOGLE_COOKIE_INFO = 'angia:google-cookie:v1';

const oidcSchema = z.object({
  state: z.string().min(1),
  codeVerifier: z.string().min(1),
  nonce: z.string().min(1),
});

const signupSchema = z.object({
  googleSubject: z.string().min(1),
  email: z.email(),
  displayName: z.string().min(1),
});

async function writeSignedJson(
  c: Context,
  name: string,
  value: unknown,
  settings: CookieSettings,
  maxAge: number,
) {
  const key = deriveDomainSecretString(settings.secret, GOOGLE_COOKIE_INFO);
  await setSignedCookie(c, name, JSON.stringify(value), key, {
    path: COOKIE_PATH,
    httpOnly: true,
    secure: settings.secure,
    sameSite: 'Lax',
    maxAge,
  });
}

async function readSignedJson<T>(
  c: Context,
  name: string,
  schema: z.ZodType<T>,
  settings: CookieSettings,
): Promise<T | null> {
  const key = deriveDomainSecretString(settings.secret, GOOGLE_COOKIE_INFO);
  const raw = await getSignedCookie(c, key, name);
  if (!raw) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export const writePendingGoogleOidc = (c: Context, pending: PendingLogin, settings: CookieSettings) =>
  writeSignedJson(c, OIDC_COOKIE, pending, settings, 10 * 60);

export async function takePendingGoogleOidc(
  c: Context,
  settings: CookieSettings,
): Promise<PendingLogin | null> {
  const parsed = await readSignedJson(c, OIDC_COOKIE, oidcSchema, settings);
  deleteCookie(c, OIDC_COOKIE, { path: COOKIE_PATH, secure: settings.secure });
  return parsed;
}

export const writePendingGoogleSignup = (c: Context, signup: PendingGoogleSignup, settings: CookieSettings) =>
  writeSignedJson(c, SIGNUP_COOKIE, signup, settings, 15 * 60);

export const readPendingGoogleSignup = (c: Context, settings: CookieSettings) =>
  readSignedJson(c, SIGNUP_COOKIE, signupSchema, settings);

export const clearPendingGoogleSignup = (c: Context, settings: CookieSettings) => {
  deleteCookie(c, SIGNUP_COOKIE, { path: COOKIE_PATH, secure: settings.secure });
};
