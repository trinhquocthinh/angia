import { sql } from 'drizzle-orm';
import { newId } from '../../apps/api/src/shared/db/schema/newId.js';
import type { FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import { assertLegalDocumentUnchanged } from './assertLegalDocumentUnchanged.js';
import type { SeedFakeEnv } from './parseSeedFakeOptions.js';
import type { readLegalManifest } from './readLegalManifest.js';
import { SeedFakeError } from './SeedFakeError.js';

type ManifestLegalDoc = Awaited<ReturnType<typeof readLegalManifest>>[number];

type SeedFakeBeforeCounts = {
  accounts: number;
  families: number;
  healthProfiles: number;
  sourceDocuments: number;
  adminAuditEvents: number;
  deletedUsernames: number;
};

type SeedFakeAfterCounts = {
  accounts: number;
  families: number;
  healthProfiles: number;
  profileGuardians: number;
  sourceDocuments: number;
  uploadBatches: number;
  extractions: number;
  familyInvitations: number;
  profileLinkInvitations: number;
  oidcAccounts: number;
  legalAcceptances: number;
  adminAuditEvents: number;
  medicationCourses: number;
  reminders: number;
  painIssues: number;
  measurements: number;
};

export interface SeedFakeReport {
  env: SeedFakeEnv;
  seededAt: string;
  productionCopiedRecords: 0;
  beforeCounts: SeedFakeBeforeCounts;
  afterCounts: SeedFakeAfterCounts;
  families: Array<{ id: string; name: string; ownerUsername: string; profileCount: number }>;
  accounts: Array<{ username: string; roleLabel: string; hasFamily: boolean }>;
}

export async function checkSeedTarget(tx: FamilyScopedTx, env: SeedFakeEnv): Promise<void> {
  const { rows } = await tx.execute<{
    owner: boolean;
    db_not_prod: boolean;
    user_not_prod: boolean;
    env_match: boolean;
  }>(sql`SELECT
    pg_get_userbyid(c.relowner) = current_user AS owner,
    current_database() !~* 'prod' AS db_not_prod,
    current_user !~* 'prod' AS user_not_prod,
    (${env === 'test'} OR (current_database() = 'angia_' || ${env}::text AND current_user = 'angia_' || ${env}::text)) AS env_match
    FROM pg_class c WHERE c.oid = 'public.families'::regclass`);
  const r = rows[0];
  if (!r?.owner || !r.db_not_prod || !r.user_not_prod || !r.env_match) {
    throw new SeedFakeError(
      'Cần role owner của bảng families, không phải môi trường prod và đúng tên DB/role theo --env.',
    );
  }
}

export async function assertEmptyDatabase(tx: FamilyScopedTx): Promise<SeedFakeBeforeCounts> {
  const { rows } = await tx.execute<SeedFakeBeforeCounts>(sql`SELECT
    (SELECT count(*)::int FROM public.accounts) AS accounts,
    (SELECT count(*)::int FROM public.families) AS families,
    (SELECT count(*)::int FROM public.health_profiles) AS "healthProfiles",
    (SELECT count(*)::int FROM public.source_documents) AS "sourceDocuments",
    (SELECT count(*)::int FROM public.admin_audit_events) AS "adminAuditEvents",
    (SELECT count(*)::int FROM public.deleted_usernames) AS "deletedUsernames"`);
  const counts = rows[0]!;
  if (Object.values(counts).some((count) => count > 0)) {
    throw new SeedFakeError('Cơ sở dữ liệu không rỗng; từ chối nạp dữ liệu giả để tránh ghi đè dữ liệu.');
  }
  return counts;
}

export async function syncLegalVersions(
  tx: FamilyScopedTx,
  docs: readonly ManifestLegalDoc[],
): Promise<{ terms: string; privacy: string }> {
  for (const doc of docs) {
    const inserted = await tx.execute<{ id: string }>(sql`INSERT INTO public.legal_document_versions
      (id,kind,version,published_at,material,content_path,sha256)
      VALUES(${newId()}::uuid,${doc.kind},${doc.version},${doc.publishedAt},${doc.material},${doc.contentPath},${doc.sha256})
      ON CONFLICT (kind,version) DO NOTHING RETURNING id`);
    if (inserted.rows.length > 0) continue;
    const existing = await tx.execute<{
      sha256: string;
      material: boolean;
      publishedAt: Date;
      contentPath: string;
    }>(sql`SELECT sha256,material,published_at AS "publishedAt",content_path AS "contentPath"
      FROM public.legal_document_versions WHERE kind=${doc.kind} AND version=${doc.version} FOR SHARE`);
    if (!existing.rows[0]) throw new SeedFakeError('Không đọc được văn bản pháp lý đã tồn tại.');
    try {
      assertLegalDocumentUnchanged(
        { ...existing.rows[0], publishedAt: new Date(existing.rows[0].publishedAt) },
        doc,
      );
    } catch (error) {
      throw new SeedFakeError(
        error instanceof Error ? error.message : 'Văn bản pháp lý không khớp manifest.',
      );
    }
  }
  const latest = async (kind: 'terms' | 'privacy') =>
    (
      await tx.execute<{ id: string }>(sql`SELECT id FROM public.legal_document_versions
      WHERE kind=${kind} ORDER BY published_at DESC LIMIT 1`)
    ).rows[0]?.id;
  const [terms, privacy] = [await latest('terms'), await latest('privacy')];
  if (!terms || !privacy) throw new SeedFakeError('Thiếu phiên bản văn bản pháp lý terms hoặc privacy.');
  return { terms, privacy };
}

export async function readAfterCounts(tx: FamilyScopedTx): Promise<SeedFakeAfterCounts> {
  const { rows } = await tx.execute<SeedFakeAfterCounts>(sql`SELECT
    (SELECT count(*)::int FROM public.accounts) AS accounts,
    (SELECT count(*)::int FROM public.families) AS families,
    (SELECT count(*)::int FROM public.health_profiles) AS "healthProfiles",
    (SELECT count(*)::int FROM public.profile_guardians) AS "profileGuardians",
    (SELECT count(*)::int FROM public.source_documents) AS "sourceDocuments",
    (SELECT count(*)::int FROM public.upload_batches) AS "uploadBatches",
    (SELECT count(*)::int FROM public.extractions) AS extractions,
    (SELECT count(*)::int FROM public.family_invitations) AS "familyInvitations",
    (SELECT count(*)::int FROM public.profile_link_invitations) AS "profileLinkInvitations",
    (SELECT count(*)::int FROM public.accounts WHERE oidc_subject IS NOT NULL) AS "oidcAccounts",
    (SELECT count(*)::int FROM public.legal_acceptances) AS "legalAcceptances",
    (SELECT count(*)::int FROM public.admin_audit_events) AS "adminAuditEvents",
    (SELECT count(*)::int FROM public.medication_courses) AS "medicationCourses",
    (SELECT count(*)::int FROM public.reminders) AS reminders,
    (SELECT count(*)::int FROM public.pain_issues) AS "painIssues",
    (SELECT count(*)::int FROM public.measurements) AS measurements`);
  return rows[0]!;
}
