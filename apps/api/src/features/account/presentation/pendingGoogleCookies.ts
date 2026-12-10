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
const OIDC_TTL_SECONDS = 10 * 60;
const OIDC_TTL_MS = OIDC_TTL_SECONDS * 1000;
const OIDC_PURPOSE = 'google_oidc';
const SIGNUP_TTL_SECONDS = 15 * 60;
const SIGNUP_TTL_MS = SIGNUP_TTL_SECONDS * 1000;
const SIGNUP_PURPOSE = 'google_signup';

const expSchema = z.number().int().finite().positive();

const oidcSchema = z.strictObject({
  purpose: z.literal(OIDC_PURPOSE),
  exp: expSchema,
  state: z.string().min(1),
  codeVerifier: z.string().min(1),
  nonce: z.string().min(1),
});

const signupSchema = z.strictObject({
  purpose: z.literal(SIGNUP_PURPOSE),
  exp: expSchema,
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

async function readSignedJson<T extends { exp: number }>(
  c: Context,
  name: string,
  schema: z.ZodType<T>,
  settings: CookieSettings,
  now: () => Date,
): Promise<T | null> {
  const key = deriveDomainSecretString(settings.secret, GOOGLE_COOKIE_INFO);
  const raw = await getSignedCookie(c, key, name);
  if (!raw) return null;
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    if (!(now().getTime() < parsed.data.exp)) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export const writePendingGoogleOidc = (
  c: Context,
  pending: PendingLogin,
  settings: CookieSettings,
  now: () => Date = () => new Date(),
) =>
  writeSignedJson(
    c,
    OIDC_COOKIE,
    {
      purpose: OIDC_PURPOSE,
      exp: now().getTime() + OIDC_TTL_MS,
      state: pending.state,
      codeVerifier: pending.codeVerifier,
      nonce: pending.nonce,
    },
    settings,
    OIDC_TTL_SECONDS,
  );

export async function takePendingGoogleOidc(
  c: Context,
  settings: CookieSettings,
  now: () => Date = () => new Date(),
): Promise<PendingLogin | null> {
  const parsed = await readSignedJson(c, OIDC_COOKIE, oidcSchema, settings, now);
  deleteCookie(c, OIDC_COOKIE, { path: COOKIE_PATH, secure: settings.secure });
  if (!parsed) return null;
  return {
    state: parsed.state,
    codeVerifier: parsed.codeVerifier,
    nonce: parsed.nonce,
  };
}

export const writePendingGoogleSignup = (
  c: Context,
  signup: PendingGoogleSignup,
  settings: CookieSettings,
  now: () => Date = () => new Date(),
) =>
  writeSignedJson(
    c,
    SIGNUP_COOKIE,
    {
      purpose: SIGNUP_PURPOSE,
      exp: now().getTime() + SIGNUP_TTL_MS,
      googleSubject: signup.googleSubject,
      email: signup.email,
      displayName: signup.displayName,
    },
    settings,
    SIGNUP_TTL_SECONDS,
  );

export async function readPendingGoogleSignup(
  c: Context,
  settings: CookieSettings,
  now: () => Date = () => new Date(),
): Promise<PendingGoogleSignup | null> {
  const parsed = await readSignedJson(c, SIGNUP_COOKIE, signupSchema, settings, now);
  if (!parsed) return null;
  return {
    googleSubject: parsed.googleSubject,
    email: parsed.email,
    displayName: parsed.displayName,
  };
}

export const clearPendingGoogleSignup = (c: Context, settings: CookieSettings) => {
  deleteCookie(c, SIGNUP_COOKIE, { path: COOKIE_PATH, secure: settings.secure });
};
