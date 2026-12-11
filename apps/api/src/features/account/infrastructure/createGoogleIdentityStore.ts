import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import type { Database } from '@src/shared/db/createDatabase.js';
import { accounts, legalAcceptances } from '@src/shared/db/schema/index.js';
import type { CurrentLegalVersions, ProfileLinkVerifier } from '../application/ports.js';
import type {
  GoogleFindOrLinkResult,
  GoogleIdentityStore,
  GoogleSignupRecordOutcome,
} from '../application/googleAuthPorts.js';
import { acceptRegistrationInvitation } from './acceptRegistrationInvitation.js';
import { checkRegistrationInvitation } from './checkRegistrationInvitation.js';
import { isVerifiedEmailConflict } from './isVerifiedEmailConflict.js';
import { RegistrationRejected } from './RegistrationRejected.js';
import { lockRegistrationIp } from '@src/shared/registration/infrastructure/lockRegistrationIp.js';
import { assertRegistrationQuota } from '@src/shared/registration/infrastructure/assertRegistrationQuota.js';
import { registrationEvents } from '@src/shared/db/schema/registrationEvents.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type RegisterInput = Parameters<GoogleIdentityStore['register']>[0];

async function findByGoogleSubject(tx: Tx, googleSubject: string) {
  const [row] = await tx
    .select({
      id: accounts.id,
      lockedAt: accounts.lockedAt,
      displayName: accounts.displayName,
      familyId: accounts.familyId,
      legalRef: accounts.legalRef,
    })
    .from(accounts)
    .where(and(eq(accounts.googleSubject, googleSubject), isNull(accounts.deletedAt)))
    .for('update');
  return row ?? null;
}

async function findByVerifiedEmail(tx: Tx, emailNormalized: string) {
  const [row] = await tx
    .select({
      id: accounts.id,
      googleSubject: accounts.googleSubject,
      lockedAt: accounts.lockedAt,
      displayName: accounts.displayName,
      familyId: accounts.familyId,
      legalRef: accounts.legalRef,
    })
    .from(accounts)
    .where(
      and(
        sql`lower(${accounts.email}) = ${emailNormalized}`,
        isNotNull(accounts.emailVerifiedAt),
        isNull(accounts.deletedAt),
      ),
    )
    .for('update');
  return row ?? null;
}

async function recordLegalAcceptances(tx: Tx, legalRef: string, legal: CurrentLegalVersions) {
  await tx
    .insert(legalAcceptances)
    .values([
      { accountRef: legalRef, versionId: legal.termsVersionId },
      { accountRef: legalRef, versionId: legal.privacyVersionId },
    ])
    .onConflictDoNothing();
}

async function finalizeExistingAccount(
  tx: Tx,
  account: { id: string; displayName: string; familyId: string | null; legalRef: string },
  input: RegisterInput,
  invitationKind: 'join_family' | 'found_family' | undefined,
): Promise<GoogleSignupRecordOutcome> {
  await recordLegalAcceptances(tx, account.legalRef, input.legalAcceptance);
  const familyId =
    account.familyId === null && invitationKind === 'join_family' && input.invitationToken
      ? await acceptRegistrationInvitation(tx, account.id, input.invitationToken)
      : account.familyId;
  return { ok: true, account: { id: account.id, displayName: account.displayName, familyId } };
}

async function insertGoogleAccount(
  tx: Tx,
  input: RegisterInput,
  profileLinkVerifier?: ProfileLinkVerifier,
): Promise<GoogleSignupRecordOutcome> {
  if (input.registrationIpHash) await lockRegistrationIp(tx, input.registrationIpHash);
  const invitation = await checkRegistrationInvitation(tx, input, profileLinkVerifier);
  const bySub = await findByGoogleSubject(tx, input.googleSubject);
  if (bySub) {
    if (bySub.lockedAt !== null) return { ok: false, code: 'ERR_ACCOUNT_LOCKED' };
    return finalizeExistingAccount(tx, bySub, input, invitation?.kind);
  }
  const byEmail = await findByVerifiedEmail(tx, input.emailNormalized);
  if (byEmail) {
    if (byEmail.lockedAt !== null) return { ok: false, code: 'ERR_ACCOUNT_LOCKED' };
    if (byEmail.googleSubject !== null && byEmail.googleSubject !== input.googleSubject) {
      return { ok: false, code: 'ERR_EMAIL_TAKEN' };
    }
    if (byEmail.googleSubject === null) {
      await tx
        .update(accounts)
        .set({ googleSubject: input.googleSubject })
        .where(eq(accounts.id, byEmail.id));
    }
    return finalizeExistingAccount(tx, byEmail, input, invitation?.kind);
  }
  if (input.registrationIpHash) await assertRegistrationQuota(tx, input.registrationIpHash);
  const [created] = await tx
    .insert(accounts)
    .values({
      googleSubject: input.googleSubject,
      usernameNormalized: null,
      displayName: input.displayName,
      email: input.emailNormalized,
      emailVerifiedAt: sql`now()`,
    })
    .returning({ id: accounts.id, displayName: accounts.displayName, legalRef: accounts.legalRef });
  if (!created) throw new Error('INSERT accounts Google không trả về dòng nào');
  if (input.registrationIpHash)
    await tx.insert(registrationEvents).values({ accountId: created.id, ipHash: input.registrationIpHash });
  await recordLegalAcceptances(tx, created.legalRef, input.legalAcceptance);
  const familyId =
    invitation?.kind === 'join_family' && input.invitationToken
      ? await acceptRegistrationInvitation(tx, created.id, input.invitationToken)
      : null;
  return { ok: true, account: { id: created.id, displayName: created.displayName, familyId } };
}

export function createGoogleIdentityStore(
  db: Database,
  profileLinkVerifier?: ProfileLinkVerifier,
): GoogleIdentityStore {
  return {
    findOrLink({ googleSubject, emailNormalized }): Promise<GoogleFindOrLinkResult> {
      return db.transaction(async (tx) => {
        const bySub = await findByGoogleSubject(tx, googleSubject);
        if (bySub)
          return bySub.lockedAt !== null ? { kind: 'locked' } : { kind: 'matched', accountId: bySub.id };
        const byEmail = await findByVerifiedEmail(tx, emailNormalized);
        if (!byEmail) return { kind: 'not_found' };
        if (byEmail.lockedAt !== null) return { kind: 'locked' };
        if (byEmail.googleSubject !== null && byEmail.googleSubject !== googleSubject) {
          return { kind: 'conflict' };
        }
        if (byEmail.googleSubject === null) {
          await tx.update(accounts).set({ googleSubject }).where(eq(accounts.id, byEmail.id));
        }
        return { kind: 'matched', accountId: byEmail.id };
      });
    },
    async register(input) {
      try {
        return await db.transaction((tx) => insertGoogleAccount(tx, input, profileLinkVerifier));
      } catch (error) {
        if (error instanceof RegistrationRejected) {
          const outcome = error.outcome;
          if (outcome.code === 'ERR_LEGAL_VERSION_OUTDATED') return outcome;
          if (outcome.code === 'ERR_USERNAME_TAKEN') return { ok: false, code: 'ERR_EMAIL_TAKEN' };
          return { ok: false, code: outcome.code };
        }
        if (isVerifiedEmailConflict(error)) return { ok: false, code: 'ERR_EMAIL_TAKEN' };
        throw error;
      }
    },
  };
}
