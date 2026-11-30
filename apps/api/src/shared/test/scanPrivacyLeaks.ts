export interface AuditMetadataRow {
  action: string;
  metadata: Record<string, unknown>;
}

export interface SentEmailRecord {
  from: string;
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface PrivacyCanaries {
  all: string[];
  forEmail: string[];
}

interface ScanPrivacyLeaksInput {
  auditRows: AuditMetadataRow[];
  sentEmails: SentEmailRecord[];
  appBaseUrl: string;
  canaries: PrivacyCanaries;
}

const URL_PATTERN = /https?:\/\/[^\s"'<>]+/gi;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAllowedAuditMetadata(action: string, metadata: Record<string, unknown>): boolean {
  const keys = Object.keys(metadata);
  if (keys.length === 0) return true;
  return action === 'member_removed' && keys.length === 1 && metadata.reason === 'removed_from_family';
}

function collectCanaryHits(targetLabel: string, haystack: string, canaries: string[]): string[] {
  const normalized = haystack.toLowerCase();
  const hits: string[] = [];
  for (const canary of canaries) {
    if (canary.length === 0) continue;
    if (normalized.includes(canary.toLowerCase())) {
      hits.push(`${targetLabel}: rò rỉ canary "${canary}"`);
    }
  }
  return hits;
}

function scanAuditRow(row: AuditMetadataRow, index: number, canaries: string[]): string[] {
  const label = `audit[${index}] (${row.action})`;
  const violations: string[] = [];
  if (!isPlainObject(row.metadata)) {
    violations.push(`${label}: metadata không phải object hợp lệ`);
  } else if (!isAllowedAuditMetadata(row.action, row.metadata)) {
    violations.push(`${label}: metadata chứa khoá hoặc giá trị không được phép`);
  }
  const serialized = JSON.stringify(row.metadata) ?? '';
  violations.push(...collectCanaryHits(label, serialized, canaries));
  return violations;
}

function scanSentEmail(
  email: SentEmailRecord,
  index: number,
  allowedPrefixes: readonly string[],
  canaries: string[],
): string[] {
  const label = `email[${index}] (${email.to})`;
  const violations: string[] = [];
  if (email.html !== undefined && email.html !== '') {
    violations.push(`${label}: trường html phải rỗng`);
  }
  const urls = email.text.match(URL_PATTERN) ?? [];
  for (const url of urls) {
    if (!allowedPrefixes.some((prefix) => url.startsWith(prefix))) {
      violations.push(`${label}: URL ngoài danh sách cho phép (${url})`);
    }
  }
  violations.push(...collectCanaryHits(label, `${email.subject}\n${email.text}`, canaries));
  return violations;
}

// TC-880 (BR-084, Tech Spec §10.5): quét metadata audit và email giao dịch không rò dữ liệu sức khỏe/bí mật.
export function scanAuditMetadataAndEmails(input: ScanPrivacyLeaksInput): string[] {
  const base = input.appBaseUrl.replace(/\/+$/, '');
  const allowedPrefixes = [`${base}/verify-email#token=`, `${base}/reset-password#token=`] as const;
  const violations: string[] = [];
  input.auditRows.forEach((row, index) => {
    violations.push(...scanAuditRow(row, index, input.canaries.all));
  });
  input.sentEmails.forEach((email, index) => {
    violations.push(...scanSentEmail(email, index, allowedPrefixes, input.canaries.forEmail));
  });
  return violations;
}
