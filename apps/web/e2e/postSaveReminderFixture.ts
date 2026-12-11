import type { DoseSlotList, ReminderRecipients } from '@angia/contracts';
import type { Page, Route } from '@playwright/test';
import { householdStartFixture } from './householdStartFixture.js';
import { REMINDER_ACCOUNT_ID, REMINDER_PROFILE_ID, reminderUiSeed } from './reminderUiSeed.js';
import { REVIEW_ID } from './reviewFixture.js';

export const POST_SAVE_PROFILE_ID = REMINDER_PROFILE_ID;
export const POST_SAVE_ACCOUNT_ID = REMINDER_ACCOUNT_ID;
export const POST_SAVE_SECOND_REVIEW_ID = '0199bc85-8918-7000-8000-000000000041';

export const TWO_SLOT_PRESCRIPTION = {
  id: '0199bc85-8918-7000-8000-000000000090',
  healthProfileId: POST_SAVE_PROFILE_ID,
  sourceDocumentId: null,
  issuedDate: '2026-11-26',
  revisitDate: null,
  facility: 'Bệnh viện Gia Định',
  diagnosis: null,
  manualWithoutSource: true,
  createdAt: '2026-11-26T03:00:00Z',
  items: [
    {
      id: '0199bc85-8918-7000-8000-000000000091',
      name: 'Amlodipin',
      strength: '5mg',
      quantityPerDose: 1,
      externalUse: false,
      doseUnit: 'viên',
      slots: ['morning'],
      durationDays: null,
      longTerm: true,
      note: null,
      totalQuantity: null,
    },
    {
      id: '0199bc85-8918-7000-8000-000000000092',
      name: 'Metformin',
      strength: '500mg',
      quantityPerDose: 1,
      externalUse: false,
      doseUnit: 'viên',
      slots: ['evening'],
      durationDays: null,
      longTerm: true,
      note: null,
      totalQuantity: null,
    },
  ],
};

export type PostSaveFixtureOptions = {
  displayName?: string;
  birthYear: number | null;
  hasLinkedAccount: boolean;
  savedSlots: DoseSlotList;
  recipientsData: ReminderRecipients;
  prescription?: typeof TWO_SLOT_PRESCRIPTION;
  forbidRecipientPut?: boolean;
  failRecipientPutOnce?: boolean;
};

type FixtureState = {
  profile: ReturnType<typeof reminderUiSeed>['profile'];
  prescription: typeof TWO_SLOT_PRESCRIPTION;
  doc1: Record<string, unknown>;
  doc2: Record<string, unknown>;
  slots: DoseSlotList;
  recipients: ReminderRecipients;
  slotPuts: unknown[];
  recipientPuts: unknown[];
  forbidRecipientPut: boolean;
  failRecipientPutOnce: boolean;
};

function buildExtraction(prescription: typeof TWO_SLOT_PRESCRIPTION) {
  return {
    type: 'prescription',
    issuedDate: '2026-11-26',
    revisitDate: null,
    facility: 'Bệnh viện Gia Định',
    diagnosis: null,
    items: prescription.items.map(({ name, strength, quantityPerDose, doseUnit, slots }) => ({
      name,
      strength,
      quantityPerDose,
      doseUnit,
      slots,
      durationDays: null,
      longTerm: true,
      note: null,
      totalQuantity: null,
    })),
  };
}

const ME_SESSION = {
  account: {
    id: POST_SAVE_ACCOUNT_ID,
    displayName: 'Lan',
    isSystemAdmin: false,
    healthProfileId: null,
  },
  family: { id: 'family', name: 'Nhà Lan', isOwner: true },
  role: 'main',
  csrfToken: 'csrf',
  authMethod: 'local',
  hasLocalCredential: true,
  onboardingCompletedAt: '2026-11-01T00:00:00.000Z',
  emailStatus: { email: null, emailVerified: false, pendingEmail: null },
  features: { redactionSuggestions: false, localEnrollmentEnabled: false },
};

async function handleReminderRoute(route: Route, path: string, state: FixtureState) {
  const req = route.request();
  if (path.endsWith('/dose-slots')) {
    if (req.method() === 'PUT') {
      const body = req.postDataJSON() as { slots: Record<string, string> };
      state.slotPuts.push(body);
      state.slots = Object.entries(body.slots).map(([slot, time]) => ({ slot, time })) as DoseSlotList;
    }
    await route.fulfill({ json: state.slots });
    return true;
  }
  if (path.endsWith('/reminder-recipients')) {
    if (req.method() === 'PUT') {
      if (state.forbidRecipientPut) {
        await route.fulfill({ status: 422, json: { error: { code: 'ERR_VALIDATION' } } });
        return true;
      }
      if (state.failRecipientPutOnce) {
        state.failRecipientPutOnce = false;
        await route.fulfill({ status: 500, json: { error: { code: 'ERR_INTERNAL' } } });
        return true;
      }
      const body = req.postDataJSON() as { recipientAccountIds: string[] };
      state.recipientPuts.push(body);
      state.recipients = {
        ...state.recipients,
        recipients: state.recipients.candidates.filter((c) => body.recipientAccountIds.includes(c.accountId)),
      };
    }
    await route.fulfill({ json: state.recipients });
    return true;
  }
  return false;
}

async function handleApiRoute(route: Route, state: FixtureState) {
  const path = new URL(route.request().url()).pathname;
  if (path === '/api/me') return route.fulfill({ json: ME_SESSION });
  if (path === '/api/health-profiles') return route.fulfill({ json: [state.profile] });
  if (await handleReminderRoute(route, path, state)) return;
  if (path.endsWith('/manual-records'))
    return route.fulfill({
      status: 201,
      json: { measurements: [], labResults: [], prescription: state.prescription },
    });
  if (path === '/api/source-documents')
    return route.fulfill({ json: { items: [state.doc1, state.doc2], nextCursor: null } });
  if (path.endsWith('/review')) {
    const document = path.includes(POST_SAVE_SECOND_REVIEW_ID) ? state.doc2 : state.doc1;
    return route.fulfill({ json: { document, extraction: buildExtraction(state.prescription) } });
  }
  if (path.endsWith('/image'))
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="white"/></svg>',
    });
  if (path.endsWith('/approve'))
    return route.fulfill({
      json: {
        document: { ...state.doc1, status: 'approved' },
        measurements: [],
        labResults: [],
        prescription: state.prescription,
      },
    });
  return route.fallback();
}

export async function setupPostSaveFixture(page: Page, options: PostSaveFixtureOptions) {
  const household = await householdStartFixture(page);
  household.family = true;
  const seed = reminderUiSeed();
  const doc1 = {
    id: REVIEW_ID,
    healthProfileId: POST_SAVE_PROFILE_ID,
    batchId: REVIEW_ID,
    type: 'prescription',
    status: 'pending_review',
    documentDate: '2026-11-26',
    mimeType: 'image/jpeg',
    sizeBytes: 1048576,
    hasImage: true,
    createdAt: '2026-11-26T03:00:00Z',
  };
  const state: FixtureState = {
    profile: {
      ...seed.profile,
      familyId: 'family',
      displayName: options.displayName ?? 'Mẹ Ngọc Lan',
      birthYear: options.birthYear,
      hasLinkedAccount: options.hasLinkedAccount,
    },
    prescription: options.prescription ?? TWO_SLOT_PRESCRIPTION,
    doc1,
    doc2: { ...doc1, id: POST_SAVE_SECOND_REVIEW_ID, batchId: POST_SAVE_SECOND_REVIEW_ID },
    slots: [...options.savedSlots],
    recipients: { ...options.recipientsData },
    slotPuts: [],
    recipientPuts: [],
    forbidRecipientPut: Boolean(options.forbidRecipientPut),
    failRecipientPutOnce: Boolean(options.failRecipientPutOnce),
  };
  await page.route('**/api/**', (route) => handleApiRoute(route, state));
  return { slotPuts: state.slotPuts, recipientPuts: state.recipientPuts };
}
