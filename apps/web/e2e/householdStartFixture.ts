import type { components } from '../src/shared/api/schema.gen.js';
import { registrationAdminRoute } from './registrationAdminRoute.js';
import type { Page, Route } from '@playwright/test';
import { currentLegal } from './accountFixture.js';
import { enrollmentAdminResponse } from './enrollmentAdminResponse.js';
import { registrationChallengeFixture } from './registrationChallengeFixture.js';

export async function householdStartFixture(page: Page) {
  const state = {
    registrationOpen: true,
    registrationError: '',
    registrationReadError: false,
    registrationHold: null as Promise<void> | null,
    invitationCount: 0,
    registrationWrites: [] as { path: string; method: string; body: unknown; csrf: string | undefined }[],
    signedIn: true,
    linked: false,
    profiles: [] as components['schemas']['ProfileListItem'][],
    family: false,
    admin: false,
    role: 'main' as 'main' | 'member',
    name: 'Nhà Lan',
    code: '',
    status: 403,
    failRefresh: false,
    meFailed: false,
    hold: null as Promise<void> | null,
    writes: [] as { body: unknown; csrf: string | undefined }[],
    readsBeforeFamily: [] as string[],
  };
  await page.route('**/api/**', (route) => householdRoute(route, state));
  return state;
}
type State = Awaited<ReturnType<typeof householdStartFixture>>;
async function householdRoute(route: Route, state: State) {
  const path = new URL(route.request().url()).pathname;
  if (path === '/api/auth/register-challenge')
    return route.fulfill({ json: await registrationChallengeFixture() });
  if (
    path === '/api/registration-switch' ||
    path === '/api/admin/registration-switch' ||
    path.startsWith('/api/admin/founding-invitations')
  )
    return registrationAdminRoute(route, state);
  if (path === '/api/me') {
    if (state.meFailed || (state.family && state.failRefresh))
      return route.fulfill({ status: 503, json: {} });
    return route.fulfill({
      status: state.signedIn ? 200 : 401,
      json: state.signedIn
        ? {
            account: {
              id: 'account',
              displayName: 'Lan',
              isSystemAdmin: state.admin,
              healthProfileId: state.linked ? 'profile' : null,
            },
            family: state.family ? { id: 'family', name: state.name, isOwner: false } : null,
            role: state.family ? state.role : null,
            csrfToken: 'csrf',
            authMethod: state.admin ? 'oidc' : 'local',
            hasLocalCredential: true,
            onboardingCompletedAt: '2026-11-01T00:00:00.000Z',
            emailStatus: { email: null, emailVerified: false, pendingEmail: null },
            features: { redactionSuggestions: false, localEnrollmentEnabled: false },
          }
        : { error: { code: 'ERR_UNAUTHENTICATED' } },
    });
  }
  if (path === '/api/legal/current') return route.fulfill({ json: currentLegal });
  // Cấu hình trình duyệt công khai, không phải dữ liệu gia đình.
  if (path === '/api/browser-policy') return route.fulfill({ json: { blockInspect: false } });
  if (path === '/api/auth/register') {
    state.signedIn = true;
    return route.fulfill({
      status: 201,
      json: { account: { id: 'account' }, session: { csrfToken: 'csrf' } },
    });
  }
  if (path === '/api/families' && route.request().method() === 'POST') return createHousehold(route, state);
  if (path === '/api/auth/logout') {
    state.signedIn = false;
    return route.fulfill({ status: 204 });
  }
  const admin = enrollmentAdminResponse(path);
  if (admin !== undefined && state.admin) return route.fulfill({ json: admin });
  if (!state.family) state.readsBeforeFamily.push(path);
  if (path === '/api/health-profiles') return route.fulfill({ json: state.profiles });
  if (path === '/api/documents/review-queue') return route.fulfill({ json: { items: [], nextCursor: null } });
  return route.fulfill({ status: 404, json: { error: { code: 'ERR_NOT_FOUND' } } });
}
async function createHousehold(route: Route, state: State) {
  state.writes.push({
    body: route.request().postDataJSON(),
    csrf: route.request().headers()['x-csrf-token'],
  });
  if (state.hold) await state.hold;
  if (state.code === 'NETWORK') return route.abort();
  if (state.code) {
    if (state.code === 'ERR_ACCOUNT_ALREADY_IN_FAMILY') state.family = true;
    return route.fulfill({
      status: state.status,
      json: { error: { code: state.code, message: 'Nội bộ không được hiển thị' } },
    });
  }
  state.family = true;
  state.linked = true;
  const { name, birthYear } = route.request().postDataJSON() as { name: string; birthYear: number };
  state.name = name;
  state.profiles = [
    {
      heightCm: null,
      weightKg: null,
      latestBloodPressure: null,
      latestBloodGlucose: null,
      id: 'profile',
      familyId: 'family',
      displayName: 'Lan',
      birthYear,
      vitalsEnabled: null,
      consentStatus: 'confirmed',
      consentSource: 'self',
      consentBasis: 'self',
      consentConfirmedAt: '2026-12-05T00:00:00.000Z',
      consentConfirmedBy: 'account',
      consentConfirmedByName: 'Lan',
      consentRespondentName: 'Lan',
      createdAt: '2026-12-05T00:00:00.000Z',
      consentAction: null,
      hasLinkedAccount: true,
    },
  ];
  return route.fulfill({ status: 201, json: { id: 'family', name: state.name } });
}
