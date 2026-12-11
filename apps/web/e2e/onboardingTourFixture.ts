import type { Page, Route } from '@playwright/test';
import { currentLegal } from './accountFixture.js';

interface OnboardingTourProfile {
  id: string;
  displayName: string;
  birthYear: number | null;
}

export interface OnboardingTourState {
  accountId: string;
  family: boolean;
  familyName: string;
  isOwner: boolean;
  role: 'main' | 'member';
  healthProfileId: string | null;
  hasMedicationData?: boolean;
  profiles: OnboardingTourProfile[];
  onboardingCompletedAt: string | null;
  completions: { csrf: string | undefined }[];
}

const FAMILY_ID = '00000000-0000-4000-8000-000000000010';
const DEFAULT_ACCOUNT_ID = '00000000-0000-4000-8000-000000000001';

export function createOnboardingTourState(overrides: Partial<OnboardingTourState> = {}): OnboardingTourState {
  return {
    accountId: DEFAULT_ACCOUNT_ID,
    family: true,
    familyName: 'Nhà Lan',
    isOwner: true,
    role: 'main',
    healthProfileId: null,
    profiles: [],
    onboardingCompletedAt: null,
    completions: [],
    ...overrides,
  };
}

export async function attachOnboardingTourRoutes(page: Page, state: OnboardingTourState) {
  await page.route('**/api/**', (route) => handleOnboardingRoute(route, state));
}

function toProfileListItem(
  profile: OnboardingTourProfile,
  accountId: string,
  healthProfileId: string | null,
) {
  return {
    id: profile.id,
    familyId: FAMILY_ID,
    displayName: profile.displayName,
    birthYear: profile.birthYear,
    vitalsEnabled: true,
    consentConfirmedAt: '2026-11-28T08:00:00.000Z',
    consentConfirmedBy: accountId,
    consentBasis: 'self',
    consentStatus: 'confirmed',
    consentSource: 'self',
    consentRespondentName: profile.displayName,
    createdAt: '2026-11-28T08:00:00.000Z',
    consentAction: null,
    hasLinkedAccount: profile.id === healthProfileId,
    consentConfirmedByName: 'Lan',
  };
}

function handleSelfProfileRoutes(route: Route, path: string, state: OnboardingTourState) {
  if (path === '/api/me/consent') {
    return route.fulfill({ json: { profile: null } });
  }
  if (path === '/api/me/profile') {
    if (!state.healthProfileId) {
      return route.fulfill({ status: 404, json: { error: { code: 'ERR_NOT_FOUND' } } });
    }
    return route.fulfill({
      json: {
        id: state.healthProfileId,
        displayName: 'Ông Nội',
        birthYear: 1954,
        consentStatus: 'confirmed',
        showsVitals: true,
      },
    });
  }
  if (path === '/api/me/profile/reminders' || path === '/api/me/profile/revisits') {
    return route.fulfill({ json: [] });
  }
  if (path === '/api/me/profile/medications/current') {
    return route.fulfill({ json: { today: '2026-11-28', courses: [] } });
  }
  if (path === '/api/me/profile/timeline') {
    return route.fulfill({ json: { items: [], nextCursor: null } });
  }
  return null;
}

function handleFamilyRoutes(route: Route, path: string, method: string, state: OnboardingTourState) {
  if (path === '/api/families' && method === 'POST') {
    const body = route.request().postDataJSON() as { name: string; birthYear: number };
    state.family = true;
    state.isOwner = true;
    state.role = 'main';
    state.familyName = body.name;
    state.healthProfileId = '00000000-0000-4000-8000-000000000020';
    state.profiles = [{ id: state.healthProfileId, displayName: 'Lan', birthYear: body.birthYear }];
    return route.fulfill({ status: 201, json: { id: FAMILY_ID, name: state.familyName } });
  }
  if (path === '/api/family/members') {
    return route.fulfill({
      json: {
        members: [
          {
            accountId: state.accountId,
            displayName: 'Lan',
            role: state.role,
            isOwner: state.isOwner,
            isSelf: true,
          },
        ],
      },
    });
  }
  if (path === '/api/family/ownership-offers/current' || path === '/api/family/deletion-request/current') {
    return route.fulfill({ status: 404, json: { error: { code: 'ERR_NOT_FOUND' } } });
  }
  return null;
}

function handleOnboardingRoute(route: Route, state: OnboardingTourState) {
  const path = new URL(route.request().url()).pathname;
  const method = route.request().method();
  if (path === '/api/me') {
    return route.fulfill({
      status: 200,
      json: {
        account: {
          id: state.accountId,
          displayName: 'Lan',
          isSystemAdmin: false,
          healthProfileId: state.healthProfileId,
        },
        family: state.family ? { id: FAMILY_ID, name: state.familyName, isOwner: state.isOwner } : null,
        role: state.family ? state.role : null,
        csrfToken: 'csrf-tour',
        authMethod: 'local',
        hasLocalCredential: true,
        onboardingCompletedAt: state.onboardingCompletedAt,
        ...(state.hasMedicationData !== undefined ? { hasMedicationData: state.hasMedicationData } : {}),
        emailStatus: { email: null, emailVerified: false, pendingEmail: null },
        features: { redactionSuggestions: false, localEnrollmentEnabled: false },
      },
    });
  }
  if (path === '/api/me/onboarding-completion' && method === 'POST') {
    state.completions.push({ csrf: route.request().headers()['x-csrf-token'] });
    state.onboardingCompletedAt ??= '2026-11-28T12:00:00.000Z';
    return route.fulfill({ status: 204 });
  }
  const familyHandled = handleFamilyRoutes(route, path, method, state);
  if (familyHandled) return familyHandled;
  const selfHandled = handleSelfProfileRoutes(route, path, state);
  if (selfHandled) return selfHandled;
  if (path === '/api/legal/current') return route.fulfill({ json: currentLegal });
  if (path === '/api/health-profiles') {
    return route.fulfill({
      json: state.profiles.map((p) => toProfileListItem(p, state.accountId, state.healthProfileId)),
    });
  }
  if (path === '/api/health-profiles/linkable-accounts') return route.fulfill({ json: [] });
  if (path === '/api/documents/review-queue') return route.fulfill({ json: { items: [], nextCursor: null } });
  if (/^\/api\/health-profiles\/[^/]+\/reminders$/.test(path)) return route.fulfill({ json: [] });
  return route.fulfill({ status: 404, json: { error: { code: 'ERR_NOT_FOUND' } } });
}
