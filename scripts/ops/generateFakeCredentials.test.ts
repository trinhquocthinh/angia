import { describe, expect, it } from 'vitest';
import { forbiddenWords } from '../../packages/contracts/src/painJournal/forbiddenWords.js';
import { validateNewPassword } from '../../apps/api/src/features/account/domain/validateNewPassword.js';
import { generateFakeCredentials } from './generateFakeCredentials.js';
import { FAKE_HEALTH_SAMPLE_TEXTS } from './seedFakeFamilyHealth.js';

const EXTRA_FORBIDDEN_WORDS = ['xấu', 'bất thường', 'ổn định'] as const;
const ALL_FORBIDDEN_WORDS = [...forbiddenWords, ...EXTRA_FORBIDDEN_WORDS];

function containsForbiddenWord(text: string): string | undefined {
  const lower = text.toLocaleLowerCase('vi');
  return ALL_FORBIDDEN_WORDS.find((word) => {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}([^\\p{L}\\p{N}]|$)`, 'u');
    return regex.test(lower);
  });
}

describe('TC-879: sinh 6 tài khoản giả và kiểm tra nội dung trung tính', () => {
  it('TC-879: tạo đúng 6 tài khoản local giả cho Nhà A, Nhà B và người ngoài', () => {
    const accounts = generateFakeCredentials();
    expect(accounts).toHaveLength(6);

    const summary = accounts.map((a) => ({
      username: a.username,
      familyKey: a.familyKey,
      familyRole: a.familyRole,
      isOwner: a.isOwner,
      hasLinkedProfile: a.hasLinkedProfile,
    }));

    expect(summary).toEqual([
      { username: 'fake.a.owner', familyKey: 'A', familyRole: 'main', isOwner: true, hasLinkedProfile: true },
      {
        username: 'fake.a.caregiver',
        familyKey: 'A',
        familyRole: 'main',
        isOwner: false,
        hasLinkedProfile: true,
      },
      {
        username: 'fake.a.member',
        familyKey: 'A',
        familyRole: 'member',
        isOwner: false,
        hasLinkedProfile: true,
      },
      { username: 'fake.b.owner', familyKey: 'B', familyRole: 'main', isOwner: true, hasLinkedProfile: true },
      {
        username: 'fake.b.member',
        familyKey: 'B',
        familyRole: 'member',
        isOwner: false,
        hasLinkedProfile: true,
      },
      {
        username: 'fake.outsider',
        familyKey: null,
        familyRole: null,
        isOwner: false,
        hasLinkedProfile: false,
      },
    ]);

    for (const account of accounts) {
      expect(account.email.endsWith('@sit.invalid')).toBe(true);
      expect(account.username).toMatch(/^[a-z0-9._-]{3,32}$/);
    }
  });

  it('TC-879: sinh mật khẩu ngẫu nhiên mạnh >= 24 ký tự thoả validateNewPassword và khác nhau giữa các lần chạy', () => {
    const firstRun = generateFakeCredentials();
    const secondRun = generateFakeCredentials();

    const firstPasswords = new Set(firstRun.map((a) => a.password));
    expect(firstPasswords.size).toBe(6);

    for (const [index, account] of firstRun.entries()) {
      expect(account.password.length).toBeGreaterThanOrEqual(24);
      expect(validateNewPassword(account.password, account.username)).toBe(true);
      expect(account.password).not.toBe(secondRun[index]!.password);
    }
  });

  it('TC-879: mọi chuỗi mẫu tài khoản và dữ liệu sức khoẻ không chứa từ cấm BR-033/BR-063', () => {
    const accounts = generateFakeCredentials();
    const allTexts = [
      ...accounts.flatMap((a) => [a.displayName, a.roleLabel, a.familyName ?? '']),
      ...FAKE_HEALTH_SAMPLE_TEXTS,
    ];

    expect(FAKE_HEALTH_SAMPLE_TEXTS.length).toBeGreaterThan(0);
    for (const text of allTexts) {
      expect(containsForbiddenWord(text), `Chuỗi "${text}" chứa từ cấm`).toBeUndefined();
    }
  });
});
