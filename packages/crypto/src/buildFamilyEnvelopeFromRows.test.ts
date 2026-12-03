import { describe, expect, it } from 'vitest';
import {
  EncryptionKeyUnavailableError,
  buildFamilyEnvelopeFromRows,
  computeSha256BlindIndex,
  createFamilyEnvelopeCrypto,
  deriveFamilySubkeys,
  generateFamilyDek,
  loadHealthMasterKeys,
  wrapFamilyDek,
} from './index.js';

const key1 = Buffer.alloc(32, 0x11).toString('base64');
const key2 = Buffer.alloc(32, 0x22).toString('base64');
const ring = loadHealthMasterKeys({ masterKeysEnv: `k2:${key2},k1:${key1}` });
const ringOnlyK2 = loadHealthMasterKeys({ masterKeysEnv: `k2:${key2}` });

const famA = '11111111-1111-4111-8111-111111111111';
const prof1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const row1 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('buildFamilyEnvelopeFromRows & verifySha256BlindIndex (SPEC-086)', () => {
  it('TC-941/TC-947: giải bọc active + decrypt_only, bỏ qua retired, zeroize DEK và kiểm tra HMAC an toàn', () => {
    const dek1 = generateFamilyDek();
    const dek2 = generateFamilyDek();
    const dek3 = generateFamilyDek();
    const wrapped1 = wrapFamilyDek(loadHealthMasterKeys({ masterKeysEnv: `k1:${key1}` }), {
      familyId: famA,
      dekVersion: 1,
      dek: dek1,
    });
    const wrapped2 = wrapFamilyDek(ring, { familyId: famA, dekVersion: 2, dek: dek2 });
    const wrapped3 = wrapFamilyDek(ring, { familyId: famA, dekVersion: 3, dek: dek3 });

    const envelope = buildFamilyEnvelopeFromRows(ring, famA, [
      { familyId: famA, dekVersion: 1, state: 'decrypt_only', wrappingMode: 'server_kek_v1', ...wrapped1 },
      { familyId: famA, dekVersion: 2, state: 'active', wrappingMode: 'server_kek_v1', ...wrapped2 },
      { familyId: famA, dekVersion: 3, state: 'retired', wrappingMode: 'server_kek_v1', ...wrapped3 },
    ]);

    expect(envelope.activeVersion).toBe(2);
    expect(envelope.getSubkeys(1)?.dekVersion).toBe(1);
    expect(envelope.getSubkeys(2)?.dekVersion).toBe(2);
    expect(envelope.getSubkeys(3)).toBeUndefined();

    const subV1 = deriveFamilySubkeys(dek1, famA, 1);
    const oldCt = envelope.sealColumn(
      { familyId: famA, ownerId: prof1, table: 'health_profiles', rowId: row1, column: 'display_name' },
      'Mẹ',
    );
    expect(oldCt.startsWith('enc1.2.')).toBe(true);
    expect(
      envelope.openColumn(
        { familyId: famA, ownerId: prof1, table: 'health_profiles', rowId: row1, column: 'display_name' },
        oldCt,
      ),
    ).toBe('Mẹ');

    const sha = 'a'.repeat(64);
    const v1Digest = computeSha256BlindIndex(subV1, {
      table: 'source_documents',
      column: 'image_sha256',
      sha256Hex: sha,
    });
    expect(envelope.verifySha256BlindIndex('source_documents', 'image_sha256', sha, v1Digest)).toBe(true);
    expect(
      envelope.verifySha256BlindIndex('source_documents', 'image_sha256', 'b'.repeat(64), v1Digest),
    ).toBe(false);
    expect(envelope.verifySha256BlindIndex('source_documents', 'image_sha256', sha, sha)).toBe(false);
    expect(envelope.verifySha256BlindIndex('source_documents', 'image_sha256', sha, 'hmac1.xyz')).toBe(false);

    const direct = createFamilyEnvelopeCrypto(famA, [subV1], 1);
    expect(direct.getSubkeys(1)).toBe(subV1);
    expect(direct.getSubkeys(2)).toBeUndefined();
  });

  it('TC-943: ném EncryptionKeyUnavailableError khi thiếu dòng active hoặc thiếu kek_id', () => {
    const dek1 = generateFamilyDek();
    const wrapped = wrapFamilyDek(loadHealthMasterKeys({ masterKeysEnv: `k1:${key1}` }), {
      familyId: famA,
      dekVersion: 1,
      dek: dek1,
    });
    expect(() => buildFamilyEnvelopeFromRows(ring, famA, [])).toThrow(EncryptionKeyUnavailableError);
    expect(() =>
      buildFamilyEnvelopeFromRows(ring, famA, [
        { familyId: famA, dekVersion: 1, state: 'decrypt_only', wrappingMode: 'server_kek_v1', ...wrapped },
      ]),
    ).toThrow(EncryptionKeyUnavailableError);
    expect(() =>
      buildFamilyEnvelopeFromRows(ringOnlyK2, famA, [
        { familyId: famA, dekVersion: 1, state: 'active', wrappingMode: 'server_kek_v1', ...wrapped },
      ]),
    ).toThrow(EncryptionKeyUnavailableError);
  });
});
