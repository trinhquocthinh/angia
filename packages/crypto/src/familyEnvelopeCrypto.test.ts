import { describe, expect, it } from 'vitest';
import { computeBlindIndex, computeSha256BlindIndex } from './blindIndex.js';
import { createFamilyEnvelopeCrypto } from './createFamilyEnvelopeCrypto.js';
import { deriveFamilySubkeys } from './deriveFamilySubkeys.js';
import { EncryptionIntegrityError, EncryptionKeyUnavailableError } from './errors.js';
import { openColumn, openJson, sealColumn, sealJson } from './familyColumnCrypto.js';
import { generateFamilyDek, unwrapFamilyDek, wrapFamilyDek } from './familyDataKeyWrap.js';
import { loadHealthMasterKeys } from './loadHealthMasterKeys.js';

const key1 = Buffer.alloc(32, 0x11).toString('base64');
const key2 = Buffer.alloc(32, 0x22).toString('base64');
const ringV1 = loadHealthMasterKeys({ masterKeysEnv: `k1:${key1}` });
const ringV2 = loadHealthMasterKeys({ masterKeysEnv: `k2:${key2},k1:${key1}` });
const ringOnlyV2 = loadHealthMasterKeys({ masterKeysEnv: `k2:${key2}` });

const famA = '11111111-1111-4111-8111-111111111111';
const famB = '22222222-2222-4222-8222-222222222222';
const prof1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const prof2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const row1 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const row2 = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const baseCtx = {
  familyId: famA,
  ownerId: prof1,
  table: 'prescriptions',
  rowId: row1,
  column: 'diagnosis',
};

describe('Mã hóa phong bì gia đình FamilyEnvelopeCrypto (SPEC-086)', () => {
  it('TC-941: bọc DEK, dẫn xuất K_col/K_obj/K_idx, sinh IV ngẫu nhiên và giải mã nguyên văn', () => {
    const dek = generateFamilyDek();
    expect(dek).toHaveLength(32);

    const wrapped = wrapFamilyDek(ringV1, { familyId: famA, dekVersion: 1, dek });
    expect(wrapped.kekId).toBe('k1');
    expect(wrapped.wrappedDek).toHaveLength(60);

    const unwrapped = unwrapFamilyDek(ringV2, { familyId: famA, dekVersion: 1, ...wrapped });
    expect(unwrapped.equals(dek)).toBe(true);

    const subV1 = deriveFamilySubkeys(dek, famA, 1);
    const subV2 = deriveFamilySubkeys(dek, famA, 2);
    expect(subV1.colKey.export().equals(subV1.objKey.export())).toBe(false);
    expect(subV1.colKey.export().equals(subV1.idxKey.export())).toBe(false);
    expect(subV1.objKey.export().equals(subV1.idxKey.export())).toBe(false);
    expect(subV1.colKey.export().equals(subV2.colKey.export())).toBe(false);

    const ct1 = sealColumn(subV1, baseCtx, 'Tăng huyết áp vô căn');
    const ct2 = sealColumn(subV1, baseCtx, 'Tăng huyết áp vô căn');
    expect(ct1.startsWith('enc1.1.')).toBe(true);
    expect(ct2.startsWith('enc1.1.')).toBe(true);
    expect(ct1).not.toBe(ct2);
    expect(openColumn(subV1, baseCtx, ct1)).toBe('Tăng huyết áp vô căn');
    expect(openColumn(subV1, baseCtx, sealColumn(subV1, baseCtx, ''))).toBe('');

    const payload = { diagnosis: 'Đái tháo đường type 2', items: [{ name: 'Metformin' }] };
    const facade = createFamilyEnvelopeCrypto(famA, [subV1, subV2], 2);
    const jsonToken = facade.sealJson(baseCtx, payload);
    expect(jsonToken.startsWith('enc1.2.')).toBe(true);
    expect(facade.openJson(baseCtx, jsonToken)).toEqual(payload);
    expect(openJson(subV1, baseCtx, sealJson(subV1, baseCtx, payload))).toEqual(payload);
  });

  it('TC-942 & TC-958: sửa bất kỳ thành phần AAD (kể cả owner_id trong cùng nhà) hoặc bit GCM tag đều thất bại', () => {
    const dek = generateFamilyDek();
    const wrapped = wrapFamilyDek(ringV1, { familyId: famA, dekVersion: 1, dek });
    expect(() => unwrapFamilyDek(ringOnlyV2, { familyId: famA, dekVersion: 1, ...wrapped })).toThrow(
      EncryptionKeyUnavailableError,
    );
    expect(() => unwrapFamilyDek(ringV1, { familyId: famB, dekVersion: 1, ...wrapped })).toThrow(
      EncryptionIntegrityError,
    );
    expect(() => unwrapFamilyDek(ringV1, { familyId: famA, dekVersion: 2, ...wrapped })).toThrow(
      EncryptionIntegrityError,
    );

    const sub = deriveFamilySubkeys(dek, famA, 1);
    const ct = sealColumn(sub, baseCtx, 'Suy tim độ II');

    expect(() => openColumn(sub, { ...baseCtx, familyId: famB }, ct)).toThrow(EncryptionIntegrityError);
    expect(() => openColumn(sub, { ...baseCtx, ownerId: prof2 }, ct)).toThrow(EncryptionIntegrityError);
    expect(() => openColumn(sub, { ...baseCtx, table: 'lab_results' }, ct)).toThrow(EncryptionIntegrityError);
    expect(() => openColumn(sub, { ...baseCtx, rowId: row2 }, ct)).toThrow(EncryptionIntegrityError);
    expect(() => openColumn(sub, { ...baseCtx, column: 'facility' }, ct)).toThrow(EncryptionIntegrityError);

    const parts = ct.split('.');
    expect(() => openColumn(sub, baseCtx, `enc1.2.${parts[2]}`)).toThrow(EncryptionIntegrityError);
    const raw = Buffer.from(parts[2]!, 'base64url');
    raw[raw.length - 1] = raw[raw.length - 1]! ^ 0x01;
    expect(() => openColumn(sub, baseCtx, `enc1.1.${raw.toString('base64url')}`)).toThrow(
      EncryptionIntegrityError,
    );
    expect(() => openColumn(sub, baseCtx, 'plaintext')).toThrow(EncryptionIntegrityError);
  });

  it('TC-944 & TC-957: Blind Index hmac1 tách biệt theo gia đình và bất biến với Unicode tương đương', () => {
    const subA = deriveFamilySubkeys(generateFamilyDek(), famA, 1);
    const subB = deriveFamilySubkeys(generateFamilyDek(), famB, 1);

    const idxA1 = computeBlindIndex(subA, {
      table: 'medication_courses',
      column: 'name_normalized',
      value: 'amlodipin 5mg',
    });
    const idxA2 = computeBlindIndex(subA, {
      table: 'medication_courses',
      column: 'name_normalized',
      value: ' \u200BAmlodipin   ５MG '.normalize('NFD'),
    });
    const idxB = computeBlindIndex(subB, {
      table: 'medication_courses',
      column: 'name_normalized',
      value: 'amlodipin 5mg',
    });

    expect(idxA1).toMatch(/^hmac1\.[0-9a-f]{64}$/);
    expect(idxA1).toBe(idxA2);
    expect(idxA1).not.toBe(idxB);

    const sha = 'a'.repeat(64);
    const imgHmac = computeSha256BlindIndex(subA, {
      table: 'source_documents',
      column: 'image_sha256',
      sha256Hex: sha.toUpperCase(),
    });
    expect(imgHmac).toMatch(/^hmac1\.[0-9a-f]{64}$/);
    expect(imgHmac).not.toBe(
      computeSha256BlindIndex(subB, {
        table: 'source_documents',
        column: 'image_sha256',
        sha256Hex: sha,
      }),
    );

    const rotatedFacade = createFamilyEnvelopeCrypto(
      famA,
      [subA, deriveFamilySubkeys(generateFamilyDek(), famA, 2)],
      2,
    );
    const allVersions = rotatedFacade.blindIndexAllVersions(
      'adherence_periods',
      'medication_name_normalized',
      'amlodipin 5mg',
    );
    expect(allVersions).toHaveLength(2);
    expect(allVersions[0]).not.toBe(allVersions[1]);
    expect(allVersions).toContain(
      rotatedFacade.blindIndex('adherence_periods', 'medication_name_normalized', 'amlodipin 5mg'),
    );
  });
});
