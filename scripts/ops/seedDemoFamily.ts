import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { eq } from 'drizzle-orm';
import { accounts, healthProfiles } from '../../apps/api/src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import { buildDemoTimeline } from './buildDemoTimeline.js';
import { createDemoWriter } from './createDemoWriter.js';
import { SeedFakeError } from './SeedFakeError.js';
import { seedDemoDocuments } from './seedDemoDocuments.js';
import { seedDemoDoses } from './seedDemoDoses.js';
import { seedDemoMedicationCourses } from './seedDemoMedicationCourses.js';
import { seedDemoPain } from './seedDemoPain.js';
import { seedDemoVitals } from './seedDemoVitals.js';
import { vnToday } from './seedFakeFamilyVitalsAndPain.js';
import type { SeedFakeImageUpload } from './withSeedFakeImages.js';

export async function seedDemoFamily(input: {
  tx: FamilyScopedTx;
  envelope: FamilyEnvelopeCrypto;
  ownerAccountId: string;
  weeks: number;
  now: Date;
  upload: SeedFakeImageUpload;
}) {
  const { tx, envelope, ownerAccountId, weeks, now, upload } = input;
  const familyId = envelope.familyId;
  const profiles = await tx
    .select({ id: healthProfiles.id, vitalsEnabled: healthProfiles.vitalsEnabled })
    .from(healthProfiles)
    .where(eq(healthProfiles.familyId, familyId));
  const members = await tx
    .select({
      id: accounts.id,
      displayName: accounts.displayName,
      familyRole: accounts.familyRole,
      healthProfileId: accounts.healthProfileId,
    })
    .from(accounts)
    .where(eq(accounts.familyId, familyId));
  const owner = members.find((a) => a.id === ownerAccountId);
  if (!owner) throw new SeedFakeError('Chủ hộ không còn thuộc gia đình đã chọn.');
  const today = vnToday(now).today;
  const timeline = buildDemoTimeline(today, weeks);
  const writer = createDemoWriter(tx, envelope);
  for (const profile of profiles) {
    const ctx = {
      tx,
      envelope,
      writer,
      familyId,
      profileId: profile.id,
      ownerAccountId,
      now,
      today,
      timeline,
      upload,
      actor: members.find((a) => a.healthProfileId === profile.id) ?? owner,
      mainAccountIds: members.filter((a) => a.familyRole === 'main').map((a) => a.id),
    };
    await seedDemoVitals(ctx, profile.vitalsEnabled === false);
    if (profile.vitalsEnabled === false) continue;
    const prescriptionId = await seedDemoDocuments(ctx);
    const courses = await seedDemoMedicationCourses(ctx, prescriptionId);
    await seedDemoDoses(ctx, courses);
    await seedDemoPain(ctx);
  }
  return { counts: writer.counts, images: writer.counts.source_documents ?? 0 };
}
