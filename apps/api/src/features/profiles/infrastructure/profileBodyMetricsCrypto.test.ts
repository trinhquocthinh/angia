import { describe, expect, it } from 'vitest';
import { createFamilyEnvelopeCrypto, deriveFamilySubkeys, generateFamilyDek } from '@angia/crypto';
import { sealNullableNumeric } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { sealProfileText } from '@src/shared/crypto/healthProfileCrypto.js';
import { createMemoryProfileRow } from '@src/shared/test/createMemoryProfileRow.js';
import { HEALTH_TABLE_CRYPTO_SPECS } from '@src/ops/healthTableCryptoSpecs.js';
import { HEALTH_SCHEMA_ENCRYPTION } from '@src/shared/test/expectedHealthSchemaEncryption.js';
import { toHealthProfile } from './profileRowMapper.js';

it('TC-971: khai báo hai cột là số mã hóa trong cả vận hành và inventory', () => {
  expect(HEALTH_TABLE_CRYPTO_SPECS.find((s) => s.table === 'health_profiles')?.numCols).toEqual([
    'height_cm',
    'weight_kg',
  ]);
  expect(HEALTH_SCHEMA_ENCRYPTION.health_profiles?.columns).toMatchObject({
    height_cm: 'enc1',
    weight_kg: 'enc1',
  });
});

describe('Giải mã chỉ số cơ thể trong hàng hồ sơ', () => {
  it('TC-971: ánh xạ số và null, AAD ràng buộc theo chính ID hồ sơ', () => {
    const familyId = '11111111-aaaa-4111-8111-111111111111';
    const id = '22222222-bbbb-4222-8222-222222222222';
    const dek = generateFamilyDek();
    try {
      const crypto = createFamilyEnvelopeCrypto(familyId, [deriveFamilySubkeys(dek, familyId, 1)], 1);
      const row = {
        ...createMemoryProfileRow(id, familyId, { displayName: 'Mẹ', birthYear: 1950 }, null),
        displayName: sealProfileText(crypto, familyId, id, 'display_name', 'Mẹ'),
        birthYear: sealProfileText(crypto, familyId, id, 'birth_year', '1950'),
        heightCm: sealNullableNumeric(crypto, familyId, id, 'health_profiles', id, 'height_cm', 165.5),
        weightKg: sealNullableNumeric(crypto, familyId, id, 'health_profiles', id, 'weight_kg', 58.4),
      };
      expect(row.heightCm).toMatch(/^enc1\./);
      expect(toHealthProfile(row, crypto)).toMatchObject({ heightCm: 165.5, weightKg: 58.4 });
      expect(toHealthProfile({ ...row, heightCm: null, weightKg: null }, crypto)).toMatchObject({
        heightCm: null,
        weightKg: null,
      });
      const other = '33333333-cccc-4333-8333-333333333333';
      const foreign = sealNullableNumeric(
        crypto,
        familyId,
        other,
        'health_profiles',
        other,
        'height_cm',
        160,
      );
      expect(() => toHealthProfile({ ...row, heightCm: foreign }, crypto)).toThrow();
    } finally {
      dek.fill(0);
    }
  });
});
