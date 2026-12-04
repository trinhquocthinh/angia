import type { TourRole } from '../../apps/web/src/features/guide/domain/tourRole.js';
import { GUIDE_SAMPLE_PROFILE_IDS } from './screenshotTargets.js';

const FAMILY_ID = '00000000-0000-4000-8000-000000000099';
const OWNER_ID = '00000000-0000-4000-8000-000000000101';
const CO_MANAGER_ID = '00000000-0000-4000-8000-000000000102';
const MEMBER_ID = '00000000-0000-4000-8000-000000000103';

export const SAMPLE_PROFILES = [
  { id: GUIDE_SAMPLE_PROFILE_IDS.mother, displayName: 'Mẹ', birthYear: 1956, linked: true },
  { id: GUIDE_SAMPLE_PROFILE_IDS.father, displayName: 'Ba', birthYear: 1954, linked: false },
  { id: GUIDE_SAMPLE_PROFILE_IDS.grandma, displayName: 'Bà ngoại', birthYear: 1940, linked: false },
  { id: GUIDE_SAMPLE_PROFILE_IDS.child, displayName: 'Bé An', birthYear: 2019, linked: false },
].map((item) => ({
  id: item.id,
  familyId: FAMILY_ID,
  displayName: item.displayName,
  birthYear: item.birthYear,
  vitalsEnabled: item.birthYear < 2010,
  consentConfirmedAt: '2026-10-01T08:00:00.000Z',
  consentConfirmedBy: OWNER_ID,
  consentBasis: item.birthYear > 2010 ? 'guardian' : 'self',
  consentStatus: 'confirmed',
  consentSource: item.birthYear > 2010 ? 'main_attested' : 'self',
  consentRespondentName: item.displayName,
  createdAt: '2026-10-01T08:00:00.000Z',
  consentAction: null,
  hasLinkedAccount: item.linked,
  consentConfirmedByName: 'Ba',
}));

export function buildReminders(date: string, profileId: string) {
  if (profileId === GUIDE_SAMPLE_PROFILE_IDS.mother) {
    const morningId = '10000000-0000-4000-8000-000000000001';
    return [
      {
        id: morningId,
        date,
        slot: 'morning',
        scheduledAt: `${date}T00:30:00.000Z`,
        medications: [
          { name: 'Amlodipin', strength: '5 mg', quantityPerDose: '1', doseUnit: 'viên' },
          { name: 'Metformin', strength: '500 mg', quantityPerDose: '1', doseUnit: 'viên' },
        ],
        confirmation: {
          reminderId: morningId,
          profileId,
          date,
          slot: 'morning',
          confirmedBy: { accountId: MEMBER_ID, displayName: 'Mẹ' },
          confirmedAt: `${date}T00:35:00.000Z`,
        },
        canConfirm: false,
        canUndo: true,
      },
      {
        id: '10000000-0000-4000-8000-000000000002',
        date,
        slot: 'evening',
        scheduledAt: `${date}T13:00:00.000Z`,
        medications: [{ name: 'Metformin', strength: '500 mg', quantityPerDose: '1', doseUnit: 'viên' }],
        confirmation: null,
        canConfirm: true,
        canUndo: false,
      },
    ];
  }
  if (profileId === GUIDE_SAMPLE_PROFILE_IDS.father) {
    return [
      {
        id: '10000000-0000-4000-8000-000000000003',
        date,
        slot: 'morning',
        scheduledAt: `${date}T01:00:00.000Z`,
        medications: [{ name: 'Losartan', strength: '50 mg', quantityPerDose: '1', doseUnit: 'viên' }],
        confirmation: null,
        canConfirm: true,
        canUndo: false,
      },
    ];
  }
  return [];
}

export function buildMeResponse(role: TourRole) {
  const isMember = role === 'member';
  return {
    account: {
      id: isMember ? MEMBER_ID : OWNER_ID,
      displayName: isMember ? 'Mẹ' : 'Ba',
      isSystemAdmin: false,
      healthProfileId: isMember ? GUIDE_SAMPLE_PROFILE_IDS.mother : null,
    },
    family: { id: FAMILY_ID, name: 'Gia đình An Gen', isOwner: role === 'owner' },
    role: isMember ? 'member' : 'main',
    csrfToken: 'csrf-guide-capture',
    authMethod: 'local',
    hasLocalCredential: true,
    onboardingCompletedAt: '2026-11-01T00:00:00.000Z',
    emailStatus: { email: 'giadinh@angia.example', emailVerified: true, pendingEmail: null },
    features: { redactionSuggestions: true, localEnrollmentEnabled: false },
  };
}

export const SAMPLE_DOCUMENTS = [
  {
    id: '50000000-0000-4000-8000-000000000001',
    healthProfileId: GUIDE_SAMPLE_PROFILE_IDS.mother,
    batchId: '60000000-0000-4000-8000-000000000001',
    type: 'prescription',
    status: 'pending_review',
    hasImage: true,
    documentDate: '2026-11-24',
    mimeType: 'image/jpeg',
    sizeBytes: 342_120,
    createdAt: '2026-11-24T09:15:00.000Z',
  },
  {
    id: '50000000-0000-4000-8000-000000000002',
    healthProfileId: GUIDE_SAMPLE_PROFILE_IDS.father,
    batchId: '60000000-0000-4000-8000-000000000002',
    type: 'lab_result',
    status: 'pending_review',
    hasImage: true,
    documentDate: '2026-11-20',
    mimeType: 'image/jpeg',
    sizeBytes: 289_400,
    createdAt: '2026-11-20T14:20:00.000Z',
  },
];

export const SAMPLE_SELF_COURSES = [
  {
    id: '70000000-0000-4000-8000-000000000001',
    healthProfileId: GUIDE_SAMPLE_PROFILE_IDS.mother,
    prescriptionItemId: null,
    source: 'prescription',
    name: 'Amlodipin',
    strength: '5 mg',
    quantityPerDose: 1,
    doseUnit: 'viên',
    slots: ['morning'],
    startDate: '2026-11-01',
    endDate: null,
    status: 'active',
    prescriptionIssuedDate: '2026-11-01',
    lastDoseAt: null,
    interval: null,
  },
  {
    id: '70000000-0000-4000-8000-000000000002',
    healthProfileId: GUIDE_SAMPLE_PROFILE_IDS.mother,
    prescriptionItemId: null,
    source: 'prescription',
    name: 'Metformin',
    strength: '500 mg',
    quantityPerDose: 1,
    doseUnit: 'viên',
    slots: ['morning', 'evening'],
    startDate: '2026-11-01',
    endDate: null,
    status: 'active',
    prescriptionIssuedDate: '2026-11-01',
    lastDoseAt: null,
    interval: null,
  },
];

export const SAMPLE_FAMILY_MEMBERS = [
  { accountId: OWNER_ID, displayName: 'Ba', role: 'main', isOwner: true, isSelf: true },
  { accountId: CO_MANAGER_ID, displayName: 'Lan', role: 'main', isOwner: false, isSelf: false },
  { accountId: MEMBER_ID, displayName: 'Mẹ', role: 'member', isOwner: false, isSelf: false },
];
