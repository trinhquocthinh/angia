const LEGAL_FILE_PATTERN = /^[a-z0-9][a-z0-9._-]*\.md$/;
const LEGAL_PREFIX = '/legal/';

export type LegalPdfTarget = {
  href: string;
  downloadName: string;
};

const STATIC_PDF_MAP: Readonly<Record<string, LegalPdfTarget>> = {
  'terms-v1-0.md': {
    href: '/legal-pdf/terms-v1-0.pdf',
    downloadName: 'dieu-khoan-su-dung-an-gia-v1.0.pdf',
  },
  'privacy-v1-0.md': {
    href: '/legal-pdf/privacy-v1-0.pdf',
    downloadName: 'chinh-sach-quyen-rieng-tu-an-gia-v1.0.pdf',
  },
  'terms-v1-1.md': {
    href: '/legal-pdf/terms-v1-1.pdf',
    downloadName: 'dieu-khoan-su-dung-an-gen-v1.1.pdf',
  },
  'privacy-v1-1.md': {
    href: '/legal-pdf/privacy-v1-1.pdf',
    downloadName: 'chinh-sach-quyen-rieng-tu-an-gen-v1.1.pdf',
  },
};

export function parseLegalFileParam(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const candidate = raw.startsWith(LEGAL_PREFIX) ? raw.slice(LEGAL_PREFIX.length) : raw;
  if (!candidate || candidate.includes('..') || !LEGAL_FILE_PATTERN.test(candidate)) return null;
  return candidate;
}

export function buildLegalReaderHref(rawUrl: string): string {
  const file = parseLegalFileParam(rawUrl);
  return file ? `/legal-view?file=${file}` : '/legal-view';
}

export function resolveLegalPdfHref(file: string): LegalPdfTarget | null {
  return Object.hasOwn(STATIC_PDF_MAP, file) ? STATIC_PDF_MAP[file]! : null;
}
