import { describe, expect, it } from 'vitest';
import { createFamilyEnvelopeCrypto, deriveFamilySubkeys, generateFamilyDek } from '@angia/crypto';
import { openProfileBirthYear, openProfileText, sealProfileText } from './healthProfileCrypto.js';

describe('TC-942 & TC-947: chuẩn hóa AAD UUID chữ thường trên healthProfileCrypto', () => {
  it('sealProfileText với UUID chữ hoa mở được bằng UUID chữ thường và ngược lại', () => {
    const familyLower = '11111111-aaaa-4111-8111-111111111111';
    const profileLower = '22222222-bbbb-4222-8222-222222222222';
    const dek = generateFamilyDek();
    try {
      const crypto = createFamilyEnvelopeCrypto(familyLower, [deriveFamilySubkeys(dek, familyLower, 1)], 1);
      const nameToken = sealProfileText(
        crypto,
        familyLower.toUpperCase(),
        profileLower.toUpperCase(),
        'display_name',
        'Cụ Hai',
      );
      expect(openProfileText(crypto, familyLower, profileLower, 'display_name', nameToken)).toBe('Cụ Hai');

      const yearToken = sealProfileText(crypto, familyLower, profileLower, 'birth_year', '1945');
      expect(
        openProfileBirthYear(crypto, familyLower.toUpperCase(), profileLower.toUpperCase(), yearToken),
      ).toBe(1945);
    } finally {
      dek.fill(0);
    }
  });
});
