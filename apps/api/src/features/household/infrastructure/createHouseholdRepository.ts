import { insertCreatorProfile } from './insertCreatorProfile.js';
import { generateFamilyDek, type HealthMasterKeyRing, wrapFamilyDek } from '@angia/crypto';
import { writeAdminAuditEvent } from '@src/shared/audit/writeAdminAuditEvent.js';
import { eq, sql } from 'drizzle-orm';
import type { Database } from '@src/shared/db/createDatabase.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { accounts, families, familyDataKeys } from '@src/shared/db/schema/index.js';
import { createRegistrationGate } from '@src/features/account/infrastructure/createRegistrationGate.js';
import { checkHouseholdCreation } from './checkHouseholdCreation.js';
import { claimFoundingInvitation } from './claimFoundingInvitation.js';
import type {
  CreateHouseholdInput,
  CreateHouseholdOutcome,
  HouseholdRepository,
} from '../application/ports.js';

async function provisionInitialFamilyDek(
  tx: FamilyScopedTx,
  familyId: string,
  masterKeys: HealthMasterKeyRing,
): Promise<void> {
  // Tech Spec §11.1 (SPEC-086): đặt app.family_id trong cùng transaction trước khi ghi family_data_keys.
  await tx.execute(sql`SELECT set_config('app.family_id', ${familyId}, true)`);
  const dek = generateFamilyDek();
  let wrapped: { kekId: string; wrappedDek: Buffer };
  try {
    wrapped = wrapFamilyDek(masterKeys, { familyId, dekVersion: 1, dek });
  } finally {
    dek.fill(0);
  }
  await tx.insert(familyDataKeys).values({
    familyId,
    dekVersion: 1,
    state: 'active',
    wrappingMode: 'server_kek_v1',
    kekId: wrapped.kekId,
    wrappedDek: wrapped.wrappedDek,
  });
}

async function insertHousehold(
  tx: FamilyScopedTx,
  accountId: string,
  input: CreateHouseholdInput,
  claimedInvitation: boolean,
  masterKeys: HealthMasterKeyRing,
): Promise<CreateHouseholdOutcome> {
  const [family] = await tx
    .insert(families)
    .values({ name: input.name, ownerAccountId: accountId })
    .returning({ id: families.id, name: families.name, createdAt: families.createdAt });
  if (!family) throw new Error('INSERT families không trả về nhà');
  await provisionInitialFamilyDek(tx, family.id, masterKeys);
  await tx
    .update(accounts)
    .set({ familyId: family.id, familyRole: 'main' })
    .where(eq(accounts.id, accountId));
  await insertCreatorProfile(tx, family.id, accountId, input.birthYear, masterKeys);
  // CP5.5: nhà mới tự có lượt mặc định; không tạo lượt dùng thử hoặc ghi dòng quota tháng.
  const event = { actorAccountId: accountId, familyId: family.id, targetAccountId: accountId };
  await writeAdminAuditEvent(tx, { ...event, action: 'family_created' });
  if (claimedInvitation) await writeAdminAuditEvent(tx, { ...event, action: 'invitation_accepted' });
  return { ok: true, family };
}

async function createInTransaction(
  tx: FamilyScopedTx,
  accountId: string,
  input: CreateHouseholdInput,
  masterKeys: HealthMasterKeyRing,
): Promise<CreateHouseholdOutcome> {
  const failure = await checkHouseholdCreation(tx, accountId);
  if (failure) return failure;
  const open = await createRegistrationGate(tx).isOpen();
  if (!input.invitationToken) {
    if (!open) return { ok: false, code: 'ERR_REGISTRATION_CLOSED' };
    return insertHousehold(tx, accountId, input, false, masterKeys);
  }
  const accepted = await claimFoundingInvitation(tx, input.invitationToken, accountId);
  if (!accepted) return { ok: false, code: open ? 'ERR_NOT_FOUND' : 'ERR_REGISTRATION_CLOSED' };
  return insertHousehold(tx, accountId, input, true, masterKeys);
}

export function createHouseholdRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
): HouseholdRepository {
  return {
    create: (accountId, input) =>
      db.transaction((tx) => createInTransaction(tx, accountId, input, masterKeys), {
        isolationLevel: 'read committed',
      }),
  };
}
