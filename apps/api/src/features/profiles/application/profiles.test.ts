import { describe, expect, it } from 'vitest';
import { createProfile } from './createProfile.js';
import { listProfiles } from './listProfiles.js';
import { listLinkableAccounts } from './listLinkableAccounts.js';
import { createMemoryProfileRepository } from '@src/shared/test/createMemoryProfileRepository.js';

const now = () => new Date('2026-10-05T17:30:00Z');

describe('Hồ sơ và đồng thuận', () => {
  it('TC-442: thiếu năm sinh bị từ chối và không tạo hồ sơ', async () => {
    const repository = createMemoryProfileRepository();
    const input = { displayName: 'Bé An' } as Parameters<typeof createProfile>[2];
    expect(await createProfile(repository, 'family-a', input, now, 'main')).toEqual({
      ok: false,
      code: 'ERR_VALIDATION',
    });
    expect(await listProfiles(repository, 'family-a', 'main')).toEqual([]);
  });
  it('TC-442: tạo hợp lệ lưu năm sinh và mặc định theo dõi theo độ tuổi', async () => {
    expect(
      await createProfile(
        createMemoryProfileRepository(),
        'family-a',
        { displayName: 'Bé An', birthYear: 2020 },
        now,
        'main',
      ),
    ).toMatchObject({ ok: true, value: { birthYear: 2020, vitalsEnabled: null } });
  });
  it('TC-008: tạo hồ sơ độc lập đúng nhóm và chưa xác nhận đồng thuận', async () => {
    const repository = createMemoryProfileRepository();
    const result = await createProfile(
      repository,
      'family-a',
      { birthYear: 1950, displayName: ' Bé An ' },
      now,
      'main',
    );
    expect(result).toMatchObject({
      ok: true,
      value: { familyId: 'family-a', displayName: 'Bé An', consentConfirmedAt: null },
    });
    expect(await listProfiles(repository, 'family-a', 'main')).toHaveLength(1);
    expect(await listProfiles(repository, 'family-b', 'main')).toEqual([]);
  });
  it('TC-009: liên kết lần đầu thành công, lần sau bị từ chối', async () => {
    const repository = createMemoryProfileRepository([
      { id: 'account-a', familyId: 'family-a', displayName: 'Mẹ', healthProfileId: null },
    ]);
    const input = { birthYear: 1950, displayName: 'Mẹ', linkedAccountId: 'account-a' };
    expect(await createProfile(repository, 'family-a', input, now, 'account-a')).toMatchObject({ ok: true });
    expect(await createProfile(repository, 'family-a', input, now, 'account-a')).toEqual({
      ok: false,
      code: 'ERR_PROFILE_ALREADY_LINKED',
    });
    expect(await listProfiles(repository, 'family-a', 'main')).toHaveLength(1);
    expect(await listLinkableAccounts(repository, 'family-a')).toEqual([]);
  });
  it('TC-576: tài khoản khác chưa được gắn ngay, hồ sơ ở pending chờ tài khoản đó xác nhận qua link', async () => {
    const repository = createMemoryProfileRepository([
      { id: 'account-a', familyId: 'family-a', displayName: 'Mẹ', healthProfileId: null },
    ]);
    const input = { birthYear: 1950, displayName: 'Mẹ', linkedAccountId: 'account-a' };
    expect(await createProfile(repository, 'family-a', input, now, 'main')).toMatchObject({
      ok: true,
      value: { consentStatus: 'pending' },
    });
    expect(await listLinkableAccounts(repository, 'family-a')).toEqual([
      { id: 'account-a', displayName: 'Mẹ' },
    ]);
  });
  it('TC-010: tài khoản khác gia đình và không tồn tại đều bị từ chối', async () => {
    const repository = createMemoryProfileRepository([
      { id: 'other', familyId: 'family-b', displayName: 'Khác', healthProfileId: null },
    ]);
    for (const linkedAccountId of ['other', 'missing']) {
      expect(
        await createProfile(
          repository,
          'family-a',
          { birthYear: 1950, displayName: 'An', linkedAccountId },
          now,
          'main',
        ),
      ).toEqual({ ok: false, code: 'ERR_NOT_FOUND' });
    }
    expect(await listProfiles(repository, 'family-a', 'main')).toEqual([]);
  });
  it.each([1899, 2027, 2026.5])('năm sinh %s không hợp lệ theo đồng hồ Việt Nam', async (birthYear) => {
    expect(
      await createProfile(
        createMemoryProfileRepository(),
        'a',
        { displayName: 'An', birthYear },
        now,
        'main',
      ),
    ).toEqual({ ok: false, code: 'ERR_VALIDATION' });
  });
  it.each([1900, 2026])('chấp nhận năm sinh biên %s', async (birthYear) => {
    expect(
      await createProfile(
        createMemoryProfileRepository(),
        'a',
        { displayName: 'An', birthYear },
        now,
        'main',
      ),
    ).toMatchObject({ ok: true, value: { birthYear } });
  });
  it('năm hiện tại tính theo Việt Nam tại giao năm, tên không hợp lệ bị từ chối', async () => {
    const repository = createMemoryProfileRepository();
    const clock = () => new Date('2025-12-31T17:00:00Z');
    expect(
      await createProfile(repository, 'a', { displayName: 'An', birthYear: 2026 }, clock, 'main'),
    ).toMatchObject({ ok: true });
    for (const displayName of ['', '   ', 'a'.repeat(61)]) {
      expect(await createProfile(repository, 'a', { birthYear: 1950, displayName }, now, 'main')).toEqual({
        ok: false,
        code: 'ERR_VALIDATION',
      });
    }
  });
  it('SPEC-004 (E37-S4): assignCreatorAsRecipient chỉ gán người tạo khi hồ sơ confirmed, không phải trẻ nhỏ và chưa liên kết', async () => {
    const recipients: Array<{ profileId: string; actorId: string }> = [];
    const repository = createMemoryProfileRepository(
      [{ id: 'acc-1', familyId: 'fam-1', displayName: 'Lan', healthProfileId: null }],
      recipients,
    );
    const adultConfirmed = await createProfile(
      repository,
      'fam-1',
      {
        displayName: 'Mẹ',
        birthYear: 1960,
        assignCreatorAsRecipient: true,
        consent: { kind: 'attestation', attestation: true, basis: 'self', respondentName: 'Mẹ' },
      },
      now,
      'acc-1',
    );
    expect(adultConfirmed.ok).toBe(true);
    expect(recipients).toHaveLength(1);
    expect(recipients[0]).toEqual({
      profileId: adultConfirmed.ok ? adultConfirmed.value.id : '',
      actorId: 'acc-1',
    });

    // Hồ sơ chưa đồng thuận, trẻ < 18t hoặc tự liên kết không gọi addCreatorReminderRecipient.
    await createProfile(
      repository,
      'fam-1',
      { displayName: 'Bố', birthYear: 1958, assignCreatorAsRecipient: true },
      now,
      'acc-1',
    );
    await createProfile(
      repository,
      'fam-1',
      {
        displayName: 'Bé An',
        birthYear: 2020,
        assignCreatorAsRecipient: true,
        consent: { kind: 'attestation', attestation: true, basis: 'guardian', respondentName: 'Lan' },
      },
      now,
      'acc-1',
    );
    await createProfile(
      repository,
      'fam-1',
      {
        displayName: 'Lan',
        birthYear: 1990,
        linkedAccountId: 'acc-1',
        assignCreatorAsRecipient: true,
        consent: { kind: 'self' },
      },
      now,
      'acc-1',
    );
    expect(recipients).toHaveLength(1);
  });
});
