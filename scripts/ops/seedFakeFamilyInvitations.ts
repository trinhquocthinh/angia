import { createHash, randomBytes } from 'node:crypto';
import { createInvitationSecretCipher } from '../../apps/api/src/features/household/infrastructure/invitationSecretCipher.js';
import { createProfileLinkTokenCodec } from '../../apps/api/src/features/profileLinks/infrastructure/createProfileLinkTokenCodec.js';
import { familyInvitations, profileLinkInvitations } from '../../apps/api/src/shared/db/schema/index.js';
import { newId } from '../../apps/api/src/shared/db/schema/newId.js';
import type { FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import type { FakeHealthSeedContext } from './seedFakeFamilyVitalsAndPain.js';

export async function seedFakeFamilyInvitations(
  tx: FamilyScopedTx,
  ctx: FakeHealthSeedContext,
  unlinkedAdultId: string,
): Promise<void> {
  const secret = process.env.INVITATION_ENCRYPTION_KEY ?? '';
  const cipher = createInvitationSecretCipher(secret);
  const hash = (value: string) => createHash('sha256').update(value).digest('hex');
  const token = randomBytes(32).toString('base64url');
  const code = randomBytes(6).toString('hex').toUpperCase();
  const id = newId();
  const expiresAt = new Date(ctx.now.getTime() + 7 * 86_400_000);
  await tx.insert(familyInvitations).values({
    id,
    familyId: ctx.familyId,
    kind: 'join_family',
    role: 'member',
    tokenHash: hash(token),
    codeHash: hash(code),
    secretCiphertext: cipher.seal(ctx.familyId, id, { token, code }),
    createdBy: ctx.ownerAccountId,
    createdAt: ctx.now,
    expiresAt,
  });
  const codec = createProfileLinkTokenCodec(secret);
  const invitationId = newId();
  const profileToken = codec.issue({ familyId: ctx.familyId, profileId: unlinkedAdultId, invitationId });
  await tx.insert(profileLinkInvitations).values({
    id: invitationId,
    familyId: ctx.familyId,
    profileId: unlinkedAdultId,
    tokenHash: codec.hash(profileToken),
    invitedByAccountId: ctx.ownerAccountId,
    createdAt: ctx.now,
    expiresAt,
  });
}
