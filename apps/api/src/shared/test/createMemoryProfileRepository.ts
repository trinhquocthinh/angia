import { createMemoryProfileRow } from './createMemoryProfileRow.js';
import type { Measurement } from '@src/features/measurements/domain/Measurement.js';
import { createMemoryProfileGuardianStore } from './createMemoryProfileGuardianStore.js';
import type { ProfileRepository, ProfileStore } from '@src/features/profiles/application/ports.js';
import type { HealthProfile } from '@src/features/profiles/domain/HealthProfile.js';

interface Account {
  id: string;
  displayName: string;
  familyId: string;
  healthProfileId: string | null;
}

const listLinkable = (accounts: Account[], familyId: string) =>
  accounts
    .filter((a) => a.familyId === familyId && !a.healthProfileId)
    .map(({ id, displayName }) => ({ id, displayName }));

// Kho giả trong bộ nhớ cho unit test; cạnh tranh đồng thời kiểm thử trên PostgreSQL thật.
export function createMemoryProfileRepository(
  accounts: Account[] = [],
  creatorRecipients: Array<{ profileId: string; actorId: string }> = [],
): ProfileRepository {
  const profiles: HealthProfile[] = [];
  const measurements: Measurement[] = [];
  const guardianStore = createMemoryProfileGuardianStore();
  return {
    withFamily: async (familyId, work) => {
      const findAccount = (id: string) => accounts.find((a) => a.id === id && a.familyId === familyId);
      const findProfile = (id: string) => profiles.find((p) => p.id === id && p.familyId === familyId);
      const store: ProfileStore = {
        ...guardianStore,
        addCreatorReminderRecipient: async (profileId, actorId) => {
          creatorRecipients.push({ profileId, actorId });
        },
        insertInitialMeasurements: async (input) => {
          measurements.push(
            ...input.map((row, i) => ({
              ...row,
              id: `measurement-${measurements.length + i}`,
              createdAt: new Date(),
            })),
          );
        },
        listProfileMeasurements: async (ids) => measurements.filter((m) => ids.includes(m.healthProfileId)),
        listProfiles: async () => profiles.filter((p) => p.familyId === familyId),
        listConsentAccounts: async () => accounts.filter((a) => a.familyId === familyId),
        listLinkableAccounts: async () => listLinkable(accounts, familyId),
        lockAccount: async (id) => findAccount(id) ?? null,
        insertProfile: async (input, receipt) => {
          const profile = createMemoryProfileRow(`profile-${profiles.length}`, familyId, input, receipt);
          profiles.push(profile);
          return profile;
        },
        linkAccount: async (id, profileId) => {
          findAccount(id)!.healthProfileId = profileId;
        },
        lockProfile: async (id) => findProfile(id) ?? null,
        updateProfile: async (id, patch) => Object.assign(findProfile(id)!, patch),
        findLinkedAccount: async (id) =>
          accounts.find((a) => a.familyId === familyId && a.healthProfileId === id) ?? null,
        saveConsentReceipt: async (id, receipt) => {
          const profile = findProfile(id)!;
          Object.assign(profile, receipt);
          return profile;
        },
        revokePendingInvitations: async () => {},
        deleteProfile: async (id) => {
          profiles.splice(
            profiles.findIndex((p) => p.id === id),
            1,
          );
        },
        enqueuePurge: async () => {},
      };
      return work(store);
    },
  };
}
