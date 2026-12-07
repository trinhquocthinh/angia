import type { Page, Route } from '@playwright/test';
import type { TourRole } from '../../apps/web/src/features/guide/domain/tourRole.js';
import {
  buildMeResponse,
  buildReminders,
  SAMPLE_DOCUMENTS,
  SAMPLE_FAMILY_MEMBERS,
  SAMPLE_PROFILES,
  SAMPLE_SELF_COURSES,
} from './guideScreenshotData.js';
import { buildDoseWeek } from './buildDoseWeek.js';
import { GUIDE_SAMPLE_PROFILE_IDS } from './screenshotTargets.js';

function todayIsoInVietnam(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '01';
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

function handleSelfRoutes(route: Route, path: string, today: string) {
  if (path === '/api/me/profile') {
    return route.fulfill({
      json: {
        id: GUIDE_SAMPLE_PROFILE_IDS.mother,
        displayName: 'Mẹ',
        birthYear: 1956,
        consentStatus: 'confirmed',
        showsVitals: true,
      },
    });
  }
  if (path === '/api/me/profile/reminders') {
    return route.fulfill({ json: buildReminders(today, GUIDE_SAMPLE_PROFILE_IDS.mother) });
  }
  if (path === '/api/me/profile/dose-week') {
    return route.fulfill({ json: buildDoseWeek(today, [GUIDE_SAMPLE_PROFILE_IDS.mother]) });
  }
  if (path === '/api/me/profile/medications/current') {
    return route.fulfill({ json: { today, courses: SAMPLE_SELF_COURSES } });
  }
  if (path === '/api/me/profile/revisits') return route.fulfill({ json: [] });
  if (path === '/api/me/profile/timeline') return route.fulfill({ json: { items: [], nextCursor: null } });
  if (path === '/api/me/consent') {
    return route.fulfill({
      json: {
        profile: {
          id: GUIDE_SAMPLE_PROFILE_IDS.mother,
          displayName: 'Mẹ',
          consentStatus: 'confirmed',
          consentConfirmedAt: '2026-10-01T08:00:00.000Z',
        },
      },
    });
  }
  return null;
}

function handleFamilyAndDocumentRoutes(route: Route, path: string) {
  if (path === '/api/family/members') return route.fulfill({ json: { members: SAMPLE_FAMILY_MEMBERS } });
  if (path === '/api/family/invitations') {
    return route.fulfill({
      json: {
        invitations: [
          {
            id: '90000000-0000-4000-8000-000000000001',
            code: 'AN8K4M9P',
            role: 'member',
            status: 'pending',
            expiresAt: '2026-12-10T08:00:00.000Z',
            createdAt: '2026-11-28T08:00:00.000Z',
            createdByName: 'Ba',
          },
        ],
      },
    });
  }
  if (path === '/api/family/usage') {
    return route.fulfill({
      json: {
        storage: { usedBytes: 18_400_000, limitBytes: 1_073_741_824 },
        dailyUploads: { used: 2, limit: 20, resetsAt: '2026-11-29T17:00:00.000Z' },
        pendingJobs: { used: 0, limit: 5 },
        aiOcr: { month: '2026-11', usedPercent: 30, anyUsed: true, exhausted: false },
      },
    });
  }
  if (path === '/api/family/scan-quota') {
    return route.fulfill({
      json: {
        month: '2026-11',
        status: 'approved',
        grantedScans: 20,
        usedScans: 6,
        heldScans: 0,
        remainingScans: 14,
        runtimeActive: true,
      },
    });
  }
  if (path === '/api/source-documents') {
    return route.fulfill({ json: { items: SAMPLE_DOCUMENTS, nextCursor: null } });
  }
  return null;
}

export async function attachGuideScreenshotFixtures(page: Page, role: TourRole): Promise<void> {
  const today = todayIsoInVietnam();
  await page.addInitScript(() => {
    localStorage.setItem('angia-theme', 'light');
    localStorage.setItem('angia-large-text', 'false');
  });
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/me') return route.fulfill({ json: buildMeResponse(role) });
    if (path === '/api/legal/current') {
      return route.fulfill({
        json: {
          terms: {
            id: 'terms-1',
            version: '1.0',
            url: '/legal/terms.md',
            publishedAt: '2026-10-01T00:00:00Z',
          },
          privacy: {
            id: 'privacy-1',
            version: '1.0',
            url: '/legal/privacy.md',
            publishedAt: '2026-10-01T00:00:00Z',
          },
        },
      });
    }
    if (path === '/api/health-profiles') return route.fulfill({ json: SAMPLE_PROFILES });
    if (path === '/api/family/dose-week') return route.fulfill({ json: buildDoseWeek(today) });
    const reminderMatch = /^\/api\/health-profiles\/([^/]+)\/reminders$/.exec(path);
    if (reminderMatch) return route.fulfill({ json: buildReminders(today, reminderMatch[1]!) });
    return (
      handleSelfRoutes(route, path, today) ??
      handleFamilyAndDocumentRoutes(route, path) ??
      route.fulfill({ status: 404, json: { error: { code: 'ERR_NOT_FOUND' } } })
    );
  });
}
