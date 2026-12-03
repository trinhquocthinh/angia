import {
  buildFamilyEnvelopeFromRows,
  EncryptionIntegrityError,
  type FamilyEnvelopeCrypto,
  type FamilyObjectKeyProvider,
  type HealthMasterKeyRing,
  type StoredFamilyDataKeyRow,
} from '@angia/crypto';
import type pg from 'pg';

const IDENT_RE = /^[a-z_][a-z0-9_]*$/;

export interface KeyAdminTxContext {
  readonly client: pg.Client;
  setFamilyScope(familyId: string): Promise<void>;
}

function quoteIdent(name: string): string {
  if (!IDENT_RE.test(name)) {
    throw new Error(`Tên role PostgreSQL không hợp lệ: ${name}`);
  }
  return `"${name}"`;
}

// Chuyển ngữ cảnh phiên sang role <owner>_key_admin (NOLOGIN NOBYPASSRLS) cho mọi thao tác xoay/cấp khóa.
export async function withKeyAdminTransaction<T>(
  client: pg.Client,
  fn: (ctx: KeyAdminTxContext) => Promise<T>,
): Promise<T> {
  await client.query('BEGIN');
  try {
    const { rows } = await client.query<{ owner_role: string }>('SELECT current_user AS owner_role');
    const keyAdminRole = `${rows[0]!.owner_role}_key_admin`;
    const roleCheck = await client.query<{ rolbypassrls: boolean; rolsuper: boolean }>(
      'SELECT rolbypassrls, rolsuper FROM pg_roles WHERE rolname = $1',
      [keyAdminRole],
    );
    const meta = roleCheck.rows[0];
    if (!meta || meta.rolbypassrls || meta.rolsuper) {
      throw new Error(`Role ${keyAdminRole} không tồn tại hoặc không đáp ứng NOBYPASSRLS.`);
    }
    await client.query(`SET LOCAL ROLE ${quoteIdent(keyAdminRole)}`);
    const result = await fn({
      client,
      setFamilyScope: async (familyId: string) => {
        await client.query(`SELECT set_config('app.family_id', $1, true)`, [familyId]);
      },
    });
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  }
}

export async function loadFamilyEnvelope(
  client: pg.Client,
  masterKeys: HealthMasterKeyRing,
  familyId: string,
): Promise<FamilyEnvelopeCrypto> {
  const { rows } = await client.query<StoredFamilyDataKeyRow>(
    `SELECT family_id AS "familyId",
            dek_version AS "dekVersion",
            state,
            wrapping_mode AS "wrappingMode",
            kek_id AS "kekId",
            wrapped_dek AS "wrappedDek"
     FROM family_data_keys
     WHERE family_id = $1
     ORDER BY dek_version ASC`,
    [familyId],
  );
  return buildFamilyEnvelopeFromRows(masterKeys, familyId, rows);
}

export function envelopeToObjectKeyProvider(envelope: FamilyEnvelopeCrypto): FamilyObjectKeyProvider {
  return {
    async getActiveObjectKey() {
      return { dekVersion: envelope.activeVersion, key: envelope.activeSubkeys.objKey };
    },
    async getObjectKeyByVersion(_familyId, dekVersion) {
      const subkeys = envelope.getSubkeys(dekVersion);
      if (!subkeys) {
        throw new EncryptionIntegrityError(
          `Thiếu khóa DEK v${dekVersion} cho gia đình ${envelope.familyId}.`,
        );
      }
      return subkeys.objKey;
    },
  };
}
