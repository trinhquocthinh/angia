import { randomBytes } from 'node:crypto';
import { validateNewPassword } from '../../apps/api/src/features/account/domain/validateNewPassword.js';
import { SeedFakeError } from './SeedFakeError.js';

export type FakeFamilyKey = 'A' | 'B';

export interface FakeAccountSeed {
  username: string;
  email: string;
  displayName: string;
  password: string;
  familyKey: FakeFamilyKey | null;
  familyName: string | null;
  familyRole: 'main' | 'member' | null;
  isOwner: boolean;
  hasLinkedProfile: boolean;
  birthYear: number | null;
  roleLabel: string;
}

interface FakeAccountTemplate {
  username: string;
  displayName: string;
  familyKey: FakeFamilyKey | null;
  familyName: string | null;
  familyRole: 'main' | 'member' | null;
  isOwner: boolean;
  hasLinkedProfile: boolean;
  birthYear: number | null;
  roleLabel: string;
}

const FAMILY_A_NAME = 'Gia đình mẫu A';
const FAMILY_B_NAME = 'Gia đình mẫu B';

export const FAKE_DEPENDENT_PROFILE_NAMES = {
  familyAUnlinkedAdult: 'Ông Nguyễn Văn Cả (Mẫu A)',
  familyASecondAdult: 'Bà Trần Thị Hòa (Mẫu A)',
  familyBUnlinkedAdult: 'Ông Lê Văn Nam (Mẫu B)',
  familyBSecondAdult: 'Bà Lê Thị Lan (Mẫu B)',
  familyAMinor: 'Bé Nguyễn Minh Khang (Mẫu A)',
  familyBMinor: 'Bé Lê Minh Quân (Mẫu B)',
} as const;

const ACCOUNT_TEMPLATES: readonly FakeAccountTemplate[] = [
  {
    username: 'fake.a.owner',
    displayName: 'Nguyễn Văn An (Mẫu A)',
    familyKey: 'A',
    familyName: FAMILY_A_NAME,
    familyRole: 'main',
    isOwner: true,
    hasLinkedProfile: true,
    birthYear: 1982,
    roleLabel: 'Chủ hộ Nhà A',
  },
  {
    username: 'fake.a.caregiver',
    displayName: 'Trần Thị Bình (Mẫu A)',
    familyKey: 'A',
    familyName: FAMILY_A_NAME,
    familyRole: 'main',
    isOwner: false,
    hasLinkedProfile: true,
    birthYear: 1984,
    roleLabel: 'Đồng quản lý Nhà A',
  },
  {
    username: 'fake.a.member',
    displayName: 'Nguyễn Minh Châu (Mẫu A)',
    familyKey: 'A',
    familyName: FAMILY_A_NAME,
    familyRole: 'member',
    isOwner: false,
    hasLinkedProfile: true,
    birthYear: 1995,
    roleLabel: 'Thành viên Nhà A',
  },
  {
    username: 'fake.b.owner',
    displayName: 'Lê Hoàng Dũng (Mẫu B)',
    familyKey: 'B',
    familyName: FAMILY_B_NAME,
    familyRole: 'main',
    isOwner: true,
    hasLinkedProfile: true,
    birthYear: 1980,
    roleLabel: 'Chủ hộ Nhà B',
  },
  {
    username: 'fake.b.member',
    displayName: 'Lê Minh Hà (Mẫu B)',
    familyKey: 'B',
    familyName: FAMILY_B_NAME,
    familyRole: 'member',
    isOwner: false,
    hasLinkedProfile: true,
    birthYear: 1992,
    roleLabel: 'Thành viên Nhà B',
  },
  {
    username: 'fake.outsider',
    displayName: 'Phạm Quốc Gia (Mẫu ngoài)',
    familyKey: null,
    familyName: null,
    familyRole: null,
    isOwner: false,
    hasLinkedProfile: false,
    birthYear: null,
    roleLabel: 'Người ngoài chưa có nhà',
  },
];

function generateStrongPassword(username: string): string {
  const password = randomBytes(24).toString('base64url');
  if (password.length < 24 || !validateNewPassword(password, username)) {
    throw new SeedFakeError('Không tạo được mật khẩu ngẫu nhiên đạt chuẩn an toàn.');
  }
  return password;
}

export function generateFakeCredentials(): FakeAccountSeed[] {
  return ACCOUNT_TEMPLATES.map((template) => ({
    ...template,
    email: `${template.username}@sit.invalid`,
    password: generateStrongPassword(template.username),
  }));
}

export function buildFakeProfileRows(
  family: { key: FakeFamilyKey; id: string; ownerId: string; ownerDisplayName: string },
  members: readonly { id: string; displayName: string; birthYear: number | null }[],
  now: Date,
  vnYear: number,
) {
  const base = { familyId: family.id, consentStatus: 'confirmed' as const, consentConfirmedAt: now };
  const linked = members.map((m) => ({
    ...base,
    displayName: m.displayName,
    birthYear: m.birthYear === null ? null : String(m.birthYear),
    vitalsEnabled: true,
    consentSource: 'self' as const,
    consentBasis: 'self' as const,
    consentConfirmedBy: m.id,
    consentRespondentName: m.displayName,
  }));
  const attested = { ...base, consentSource: 'main_attested' as const, consentConfirmedBy: family.ownerId };
  const adultNames =
    family.key === 'A'
      ? [FAKE_DEPENDENT_PROFILE_NAMES.familyAUnlinkedAdult, FAKE_DEPENDENT_PROFILE_NAMES.familyASecondAdult]
      : [FAKE_DEPENDENT_PROFILE_NAMES.familyBUnlinkedAdult, FAKE_DEPENDENT_PROFILE_NAMES.familyBSecondAdult];
  const unlinked = adultNames.map((displayName, index) => ({
    ...attested,
    displayName,
    birthYear: String(1956 + index * 3),
    vitalsEnabled: true,
    consentBasis: 'self' as const,
    consentRespondentName: displayName,
  }));
  const minor = {
    ...attested,
    displayName:
      family.key === 'A'
        ? FAKE_DEPENDENT_PROFILE_NAMES.familyAMinor
        : FAKE_DEPENDENT_PROFILE_NAMES.familyBMinor,
    birthYear: String(vnYear - (family.key === 'A' ? 8 : 10)),
    vitalsEnabled: false,
    consentBasis: 'guardian' as const,
    consentRespondentName: family.ownerDisplayName,
  };
  return [...linked, ...unlinked, minor];
}
