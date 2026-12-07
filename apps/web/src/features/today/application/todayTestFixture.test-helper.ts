import type { DoseWeek, DoseWeekDay, DoseWeekSlot } from '@angia/contracts';
import type { ProfileSession } from '@src/features/profiles/application/ports';

export const session: ProfileSession = {
  account: { id: 'a', displayName: 'Minh Anh', isSystemAdmin: false, healthProfileId: 'p-me' },
  family: { id: 'f', name: 'Nhà', isOwner: true },
  role: 'main',
  csrfToken: 'csrf',
  authMethod: 'local',
  hasLocalCredential: true,
  onboardingCompletedAt: '2026-11-01T00:00:00.000Z',
  emailStatus: { email: null, emailVerified: false, pendingEmail: null },
  features: { redactionSuggestions: false, localEnrollmentEnabled: false },
};

export const memberSession: ProfileSession = {
  ...session,
  account: { id: 'a-member', displayName: 'Ba', isSystemAdmin: false, healthProfileId: 'p-ba' },
  family: { id: 'f', name: 'Nhà', isOwner: false },
  role: 'member',
};

const ID = {
  meMorning: '00000000-0000-4000-8000-000000000001',
  meEvening: '00000000-0000-4000-8000-000000000002',
  anMorning: '00000000-0000-4000-8000-000000000003',
  anEvening: '00000000-0000-4000-8000-000000000004',
  ngoaiNoon: '00000000-0000-4000-8000-000000000005',
  baAfternoon: '00000000-0000-4000-8000-000000000006',
  baEvening: '00000000-0000-4000-8000-000000000007',
  pMe: '10000000-0000-4000-8000-000000000001',
  pAn: '10000000-0000-4000-8000-000000000002',
  pNgoai: '10000000-0000-4000-8000-000000000003',
  pBa: '10000000-0000-4000-8000-000000000004',
  account: '20000000-0000-4000-8000-000000000001',
};

export const confirmedMorningSlot: DoseWeekSlot = {
  reminderId: ID.meMorning,
  slot: 'morning',
  scheduledAt: '2026-12-07T00:00:00.000Z',
  medications: [
    { name: 'Amlodipin', strength: '5mg', quantityPerDose: '1', doseUnit: 'viên' },
    { name: 'Metformin', strength: '500mg', quantityPerDose: '1', doseUnit: 'viên' },
  ],
  confirmation: {
    reminderId: ID.meMorning,
    profileId: ID.pMe,
    date: '2026-12-07',
    slot: 'morning',
    confirmedBy: { accountId: ID.account, displayName: 'Mẹ' },
    confirmedAt: '2026-12-07T00:12:00.000Z',
  },
  canConfirm: false,
  canUndo: true,
};

export const pendingNoonSlot: DoseWeekSlot = {
  reminderId: ID.ngoaiNoon,
  slot: 'noon',
  scheduledAt: '2026-12-07T05:30:00.000Z',
  medications: [{ name: 'Vitamin D3', strength: '1000 IU', quantityPerDose: '1', doseUnit: 'viên' }],
  confirmation: null,
  canConfirm: true,
  canUndo: false,
};

const futureMorningSlot: DoseWeekSlot = {
  reminderId: null,
  slot: 'morning',
  scheduledAt: '2026-12-08T00:00:00.000Z',
  medications: [{ name: 'Amlodipin', strength: '5mg', quantityPerDose: '1', doseUnit: 'viên' }],
  confirmation: null,
  canConfirm: false,
  canUndo: false,
};

const emptyDay = (date: string): DoseWeekDay => ({ date, profiles: [] });

export const sampleDoseWeek: DoseWeek = {
  from: '2026-12-07',
  to: '2026-12-13',
  today: '2026-12-07',
  days: [
    {
      date: '2026-12-07',
      profiles: [
        {
          profileId: ID.pMe,
          displayName: 'Mẹ',
          birthYear: 1985,
          slots: [
            confirmedMorningSlot,
            {
              reminderId: ID.meEvening,
              slot: 'evening',
              scheduledAt: '2026-12-07T12:30:00.000Z',
              medications: [{ name: 'Metformin', strength: '500mg', quantityPerDose: '1', doseUnit: 'viên' }],
              confirmation: null,
              canConfirm: true,
              canUndo: false,
            },
          ],
        },
        {
          profileId: ID.pAn,
          displayName: 'Bé An',
          birthYear: 2019,
          slots: [
            {
              reminderId: ID.anMorning,
              slot: 'morning',
              scheduledAt: '2026-12-07T00:30:00.000Z',
              medications: [{ name: 'Siro ho', strength: '5ml', quantityPerDose: '5', doseUnit: 'ml' }],
              confirmation: {
                reminderId: ID.anMorning,
                profileId: ID.pAn,
                date: '2026-12-07',
                slot: 'morning',
                confirmedBy: { accountId: ID.account, displayName: 'Mẹ' },
                confirmedAt: '2026-12-07T00:35:00.000Z',
              },
              canConfirm: false,
              canUndo: false,
            },
            {
              reminderId: ID.anEvening,
              slot: 'evening',
              scheduledAt: '2026-12-07T12:30:00.000Z',
              medications: [{ name: 'Siro ho', strength: '5ml', quantityPerDose: '5', doseUnit: 'ml' }],
              confirmation: null,
              canConfirm: true,
              canUndo: false,
            },
          ],
        },
        { profileId: ID.pNgoai, displayName: 'Bà ngoại', birthYear: 1955, slots: [pendingNoonSlot] },
        {
          profileId: ID.pBa,
          displayName: 'Ba',
          birthYear: 1983,
          slots: [
            {
              reminderId: ID.baAfternoon,
              slot: 'afternoon',
              scheduledAt: '2026-12-07T08:00:00.000Z',
              medications: [{ name: 'Vitamin C', strength: '500mg', quantityPerDose: '1', doseUnit: 'viên' }],
              confirmation: null,
              canConfirm: true,
              canUndo: false,
            },
            {
              reminderId: ID.baEvening,
              slot: 'evening',
              scheduledAt: '2026-12-07T14:00:00.000Z',
              medications: [
                { name: 'Atorvastatin', strength: '10mg', quantityPerDose: '1', doseUnit: 'viên' },
              ],
              confirmation: null,
              canConfirm: true,
              canUndo: false,
            },
          ],
        },
      ],
    },
    {
      date: '2026-12-08',
      profiles: [{ profileId: ID.pMe, displayName: 'Mẹ', birthYear: 1985, slots: [futureMorningSlot] }],
    },
    emptyDay('2026-12-09'),
    emptyDay('2026-12-10'),
    emptyDay('2026-12-11'),
    emptyDay('2026-12-12'),
    emptyDay('2026-12-13'),
  ],
};

export const emptyDoseWeek: DoseWeek = {
  from: '2026-12-14',
  to: '2026-12-20',
  today: '2026-12-07',
  days: [
    emptyDay('2026-12-14'),
    emptyDay('2026-12-15'),
    emptyDay('2026-12-16'),
    emptyDay('2026-12-17'),
    emptyDay('2026-12-18'),
    emptyDay('2026-12-19'),
    emptyDay('2026-12-20'),
  ],
};
