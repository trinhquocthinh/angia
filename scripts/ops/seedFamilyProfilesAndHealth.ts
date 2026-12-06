import { eq } from 'drizzle-orm';
import { accounts, healthProfiles, profileGuardians } from '../../apps/api/src/shared/db/schema/index.js';
import { withFamilyScope, type FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import { buildFakeProfileRows } from './generateFakeCredentials.js';
import { seedFakeFamilyHealth, type FakeHealthProfileTarget } from './seedFakeFamilyHealth.js';
import { seedFakeFamilyDocuments } from './seedFakeFamilyDocuments.js';
import { seedFakeFamilyInvitations } from './seedFakeFamilyInvitations.js';
import type { StoredAccount, SeededFamily } from './runSeedFake.js';
import type { SeedFakeImageUpload } from './withSeedFakeImages.js';

export async function seedFamilyProfilesAndHealth(
  tx: FamilyScopedTx,
  family: SeededFamily,
  members: readonly StoredAccount[],
  now: Date,
  today: string,
  vnYear: number,
  upload: SeedFakeImageUpload,
): Promise<number> {
  const mainIds = members.filter((m) => m.familyRole === 'main').map((m) => m.id);
  const rows = buildFakeProfileRows(
    {
      key: family.key,
      id: family.id,
      ownerId: family.owner.id,
      ownerDisplayName: family.owner.displayName,
    },
    members,
    now,
    vnYear,
  );
  return withFamilyScope(tx, family.id, async (scoped) => {
    const inserted = await scoped
      .insert(healthProfiles)
      .values(rows)
      .returning({ id: healthProfiles.id, vitalsEnabled: healthProfiles.vitalsEnabled });
    for (const [idx, member] of members.entries()) {
      await scoped
        .update(accounts)
        .set({ healthProfileId: inserted[idx]!.id })
        .where(eq(accounts.id, member.id));
    }
    const minorProfile = inserted[inserted.length - 1]!;
    await scoped
      .insert(profileGuardians)
      .values(
        mainIds.map((accountId) => ({ familyId: family.id, healthProfileId: minorProfile.id, accountId })),
      );
    const targets: FakeHealthProfileTarget[] = inserted.map((p) => ({
      id: p.id,
      isMinor: p.vitalsEnabled === false,
    }));
    const context = {
      familyId: family.id,
      profiles: targets,
      mainAccountIds: mainIds,
      ownerAccountId: family.owner.id,
      ownerDisplayName: family.owner.displayName,
      now,
      today,
    };
    await seedFakeFamilyHealth(scoped, context);
    await seedFakeFamilyDocuments(scoped, context, inserted[0]!.id, upload);
    await seedFakeFamilyInvitations(scoped, context, inserted[members.length]!.id);
    return inserted.length;
  });
}
