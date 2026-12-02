import type { AppDependencies } from '@src/createApp.js';
import { createStubAuthDeps } from './createStubAuthDeps.js';
import { createStubRegistrationSecurity } from './createStubRegistrationSecurity.js';

const notConfigured = () => Promise.reject(new Error('Đăng ký chưa cấu hình trong ngữ cảnh này'));

export function createStubAccountDeps(): AppDependencies['account'] {
  const { login } = createStubAuthDeps();
  return {
    registrationSecurity: createStubRegistrationSecurity(),
    rateLimit: {
      store: { increment: async () => 1, read: async () => 0 },
      keyHasher: () => 'stub',
      now: () => 0,
    },
    clientIp: () => 'stub',
    appBaseUrl: 'https://angia.test',
    gate: { isOpen: notConfigured },
    legalVersions: { current: notConfigured },
    invitationVerifier: { verify: notConfigured },
    hasher: { hash: notConfigured, verify: notConfigured, needsRehash: () => false },
    accounts: { isUsernameTaken: notConfigured, register: notConfigured },
    identity: { verifyPassword: notConfigured },
    enrollmentEnabled: false,
    googleOidc: null,
    googleAccounts: { findOrLink: notConfigured, register: notConfigured },
    lookupLocalCredential: async () => ({
      hasLocalCredential: false,
      onboardingCompletedAt: null,
      isOwner: false,
      email: null,
      emailVerified: false,
      pendingEmail: null,
    }),
    enrollments: { findAccount: notConfigured, insertIfAbsent: notConfigured },
    emailPasswordResets: { request: notConfigured, findValid: notConfigured, consume: notConfigured },
    emails: { change: notConfigured, requestVerification: notConfigured, confirmVerification: notConfigured },
    passwords: { findCredential: notConfigured, replaceIfCurrent: notConfigured },
    memberPasswordResets: { authorize: notConfigured, reset: notConfigured },
    passwordResetNotices: { findLatestActor: async () => null },
    localLoginSessions: { createIfCurrent: notConfigured },
    sessions: login.sessions,
    generateToken: login.generateToken,
    now: login.now,
  };
}
