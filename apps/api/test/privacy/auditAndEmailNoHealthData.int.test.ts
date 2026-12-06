import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { confirmConsentByAttestation } from '@src/shared/test/confirmConsentByAttestation.js';
import { scanAuditMetadataAndEmails, type AuditMetadataRow } from '@src/shared/test/scanPrivacyLeaks.js';
import type { SeededSession } from '@src/shared/test/seedAuthFixtures.js';
import { createTc880Fixture, type Tc880Fixture } from './createTc880Fixture.js';

const CANARY_PASSWORDS = ['MatKhauBiMat880#A1!', 'MatKhauTam880#B2!', 'MatKhauReset880#C3!'] as const;
const GRANDMA_NAME = 'Bà Ngoại Canary 880';
const CHILD_NAME = 'Bé Minh Canary 880';
const MED_NAME = 'LosartanCanary50mg';
const PAIN_TITLE = 'Đau Khớp Gối Canary 880';
const BP_TEXT = '148/94';
const TEMP_TEXT = '38.7';
const SENSITIVE_LOCK_REASON = `${MED_NAME} ${BP_TEXT} ${GRANDMA_NAME}`;

async function mustCall(
  f: Tc880Fixture,
  user: SeededSession,
  method: string,
  path: string,
  expectedStatus: number,
  body?: unknown,
) {
  const res = await f.call(user, method, path, body);
  expect(res.status, `${method} ${path}`).toBe(expectedStatus);
  return res;
}

async function mustJson<T>(
  f: Tc880Fixture,
  user: SeededSession,
  method: string,
  path: string,
  expectedStatus: number,
  body?: unknown,
): Promise<T> {
  return (await (await mustCall(f, user, method, path, expectedStatus, body)).json()) as T;
}

function extractLinkToken(linkOrText: string, path: string): string {
  const match = new RegExp(`${path}#token=([A-Za-z0-9_-]+)`).exec(linkOrText);
  if (!match?.[1]) throw new Error(`Không tìm thấy token trong đường dẫn ${path}`);
  return match[1];
}

async function seedClinicalDataAndGuardians(f: Tc880Fixture, owner: SeededSession, coManager: SeededSession) {
  const { id: grandmaId } = await mustJson<{ id: string }>(f, owner, 'POST', '/api/health-profiles', 201, {
    displayName: GRANDMA_NAME,
    birthYear: 1945,
  });
  await confirmConsentByAttestation(f, owner, grandmaId);

  const measuredAt = new Date(Date.now() - 60_000).toISOString();
  await mustCall(f, owner, 'POST', `/api/health-profiles/${grandmaId}/temperatures`, 201, {
    celsius: 38.7,
    measuredAt,
  });
  await mustCall(f, owner, 'POST', `/api/health-profiles/${grandmaId}/manual-records`, 200, {
    type: 'device_reading',
    data: {
      type: 'device_reading',
      measuredAt: '2026-01-15',
      measuredTime: '08:15',
      kind: 'blood_pressure',
      systolic: 148,
      diastolic: 94,
      pulse: 78,
      glucoseValue: null,
      glucoseUnit: null,
    },
  });
  await mustCall(f, owner, 'POST', `/api/health-profiles/${grandmaId}/medication-courses`, 201, {
    name: MED_NAME,
    strength: '50mg',
    quantityPerDose: 1,
    doseUnit: 'viên',
    slots: ['morning'],
    startDate: '2026-01-15',
  });
  await mustCall(f, owner, 'POST', `/api/health-profiles/${grandmaId}/pain-issues`, 201, {
    region: 'knee',
    side: 'left',
    title: PAIN_TITLE,
    firstEntry: { level: 5, recordedAt: measuredAt, note: PAIN_TITLE },
  });

  const { id: childId } = await mustJson<{ id: string }>(f, owner, 'POST', '/api/health-profiles', 201, {
    displayName: CHILD_NAME,
    birthYear: new Date().getFullYear() - 6,
    consent: { kind: 'attestation', attestation: true, basis: 'guardian', respondentName: 'Chủ hộ' },
  });
  await mustCall(f, owner, 'POST', `/api/health-profiles/${childId}/guardians`, 204, {
    guardianAccountId: coManager.accountId,
  });
  await mustCall(f, coManager, 'DELETE', `/api/health-profiles/${childId}/guardians/me`, 204);
}

describe('TC-880 (BR-084, Tech Spec §10.5): audit và email giao dịch không rò dữ liệu sức khỏe hay bí mật', () => {
  let f: Tc880Fixture;

  beforeAll(async () => {
    f = await createTc880Fixture();
  });

  afterAll(async () => {
    await f?.stop();
  });

  it('TC-880: toàn bộ chuỗi nghiệp vụ v1.0 ghi audit sạch và gửi 2 email trung tính qua pg-boss', async () => {
    const admin = await f.waitingSession('Quản trị 880', true);
    await f.setRegistrationOpen(admin.accountId, true);

    const owner = await f.waitingSession('Chủ hộ 880');
    const { id: familyId } = await mustJson<{ id: string }>(f, owner, 'POST', '/api/families', 201, {
      birthYear: 1985,
      name: 'Nhà Canary 880',
    });
    const coManager = await f.session(familyId, 'main', 'Đồng quản lý 880');
    const member = await f.session(familyId, 'member', 'Thành viên 880');
    const memberToRemove = await f.session(familyId, 'member', 'Thành viên bị gỡ 880');
    const joiner = await f.waitingSession('Người được mời 880');
    const soloOwner = await f.waitingSession('Chủ hộ đơn 880');
    const runtimeSecrets = [admin, owner, coManager, member, memberToRemove, joiner, soloOwner].flatMap(
      (s) => [s.cookie, s.csrf],
    );

    await seedClinicalDataAndGuardians(f, owner, coManager);

    type InviteRes = { invitationId: string; link: string; code: string };
    const inv1 = await mustJson<InviteRes>(f, owner, 'POST', '/api/family/invitations', 201, {
      kind: 'join_family',
      role: 'member',
    });
    runtimeSecrets.push(inv1.code, new URLSearchParams(new URL(inv1.link).hash.slice(1)).get('token')!);
    await mustCall(f, owner, 'DELETE', `/api/family/invitations/${inv1.invitationId}`, 204);

    const inv2 = await mustJson<InviteRes>(f, owner, 'POST', '/api/family/invitations', 201, {
      kind: 'join_family',
      role: 'member',
    });
    const inv2Token = new URLSearchParams(new URL(inv2.link).hash.slice(1)).get('token')!;
    runtimeSecrets.push(inv2.code, inv2Token);
    await mustCall(f, joiner, 'POST', '/api/invitations/accept', 204, { token: inv2Token });
    await mustCall(f, owner, 'PATCH', `/api/family/members/${joiner.accountId}`, 204, {
      action: 'change_role',
      role: 'main',
    });

    const resetMem = await f.resetMemberPassword(
      { accountId: owner.accountId, familyId, role: 'main' },
      member.accountId,
    );
    expect(resetMem.ok).toBe(true);
    if (resetMem.ok) runtimeSecrets.push(resetMem.value.temporaryPassword);

    const offer1 = await mustJson<{ id: string }>(f, owner, 'POST', '/api/family/ownership-offers', 201, {
      targetAccountId: coManager.accountId,
    });
    await mustCall(f, coManager, 'POST', `/api/family/ownership-offers/${offer1.id}/decision`, 204, {
      accept: false,
    });
    const offer2 = await mustJson<{ id: string }>(f, owner, 'POST', '/api/family/ownership-offers', 201, {
      targetAccountId: coManager.accountId,
    });
    await mustCall(f, coManager, 'POST', `/api/family/ownership-offers/${offer2.id}/decision`, 204, {
      accept: true,
    });

    await mustCall(f, joiner, 'POST', '/api/family/leave', 204, {});
    await mustCall(f, coManager, 'PATCH', `/api/family/members/${memberToRemove.accountId}`, 204, {
      action: 'remove',
    });

    await mustCall(f, soloOwner, 'POST', '/api/families', 201, { birthYear: 1985, name: 'Nhà Xoá Thử 880' });
    const delReq = await mustJson<{ id: string }>(f, soloOwner, 'POST', '/api/family/deletion-request', 201, {
      confirmFamilyName: 'Nhà Xoá Thử 880',
    });
    await mustCall(f, soloOwner, 'DELETE', '/api/family/deletion-request', 204, { requestId: delReq.id });

    expect(await f.lockAccount(admin.accountId, member.accountId, SENSITIVE_LOCK_REASON)).not.toBeNull();
    expect(await f.unlockAccount(admin.accountId, member.accountId)).not.toBeNull();
    await f.setRegistrationOpen(admin.accountId, false);

    await f.seedLocalCredential(joiner.accountId, 'tc880.joiner', CANARY_PASSWORDS[1]);
    expect((await f.deleteAccountHttp(joiner, CANARY_PASSWORDS[1])).status).toBe(204);

    await f.seedLocalCredential(coManager.accountId, 'tc880.comanager', CANARY_PASSWORDS[0], {
      address: 'cu880@example.test',
      verified: true,
      pending: 'moi880@example.test',
    });
    expect(await f.requestVerification(coManager.accountId)).toEqual({ ok: true, sent: true });
    await f.waitForEmails(1);
    const verifyToken = extractLinkToken(f.sentEmails[0]!.text, '/verify-email');
    expect(await f.confirmVerification(verifyToken)).toEqual({ ok: true });

    expect(await f.requestPasswordReset('moi880@example.test')).toEqual({ ok: true });
    await f.waitForEmails(2);
    const resetToken = extractLinkToken(f.sentEmails[1]!.text, '/reset-password');
    expect(await f.resetPasswordByEmail(resetToken, CANARY_PASSWORDS[2])).toEqual({ ok: true });
    expect(f.sentEmails).toHaveLength(2);

    const { rows: auditRows } = await f.owner.query<AuditMetadataRow>(
      'SELECT action, metadata FROM admin_audit_events ORDER BY occurred_at, id',
    );
    expect(new Set(auditRows.map((row) => row.action)).size).toBeGreaterThanOrEqual(12);

    const forEmail = [
      ...CANARY_PASSWORDS,
      GRANDMA_NAME,
      CHILD_NAME,
      MED_NAME,
      PAIN_TITLE,
      BP_TEXT,
      TEMP_TEXT,
      ...runtimeSecrets,
    ];
    expect(
      scanAuditMetadataAndEmails({
        auditRows,
        sentEmails: f.sentEmails,
        appBaseUrl: f.appBaseUrl,
        canaries: { all: [...forEmail, verifyToken, resetToken], forEmail },
      }),
    ).toEqual([]);

    const rlsRole = await f.pool.query<{ rolbypassrls: boolean }>(
      'SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user',
    );
    expect(rlsRole.rows[0]?.rolbypassrls).toBe(false);
  });
});
