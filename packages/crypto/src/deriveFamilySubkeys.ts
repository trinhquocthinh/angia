import { createSecretKey, hkdfSync, type KeyObject } from 'node:crypto';
import { EncryptionIntegrityError } from './errors.js';

const DEK_SUBKEY_SALT = 'angia:dek:salt:v1';

export interface FamilySubkeys {
  readonly familyId: string;
  readonly dekVersion: number;
  readonly colKey: KeyObject;
  readonly objKey: KeyObject;
  readonly idxKey: KeyObject;
}

function derivePurposeKey(
  dek: Uint8Array,
  purpose: 'col' | 'obj' | 'idx',
  familyId: string,
  dekVersion: number,
): KeyObject {
  const info = JSON.stringify(['angia:subkey:v1', purpose, familyId, dekVersion]);
  return createSecretKey(Buffer.from(hkdfSync('sha256', dek, DEK_SUBKEY_SALT, info, 32)));
}

export function deriveFamilySubkeys(dek: Uint8Array, familyId: string, dekVersion: number): FamilySubkeys {
  if (dek.byteLength !== 32 || !familyId.trim() || !Number.isInteger(dekVersion) || dekVersion < 1) {
    throw new EncryptionIntegrityError('Tham số dẫn xuất khóa con gia đình không hợp lệ.');
  }
  return {
    familyId,
    dekVersion,
    colKey: derivePurposeKey(dek, 'col', familyId, dekVersion),
    objKey: derivePurposeKey(dek, 'obj', familyId, dekVersion),
    idxKey: derivePurposeKey(dek, 'idx', familyId, dekVersion),
  };
}
