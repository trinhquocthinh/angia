import { useEffect, useState } from 'react';
import { parseLegalFileParam, resolveLegalPdfHref, type LegalPdfTarget } from '../domain/legalReaderPath';
import { parseLegalMarkdown, type LegalDocumentAst } from '../domain/parseLegalMarkdown';
import { accountErrorMessage } from './accountErrorMessage';
import { parseCurrentLegal } from './parseCurrentLegal';
import type { AccountFailure, CurrentLegal, FetchCurrentLegal, FetchLegalMarkdown } from './ports';

export type LegalSwitchLinks = {
  termsFile: string;
  privacyFile: string;
};

export type LegalReaderState = {
  status: 'loading' | 'ready' | 'not_found' | 'invalid' | 'error';
  file: string | null;
  document: LegalDocumentAst | null;
  pdf: LegalPdfTarget | null;
  switchLinks: LegalSwitchLinks | null;
  errorMessage: string | null;
  retry: () => void;
};

type ReaderSnapshot = Omit<LegalReaderState, 'switchLinks' | 'retry'>;
type LoadedRecord = { key: string; snapshot: ReaderSnapshot };

function toSwitchLinks(legal: CurrentLegal): LegalSwitchLinks | null {
  const termsFile = parseLegalFileParam(legal.terms.url);
  const privacyFile = parseLegalFileParam(legal.privacy.url);
  return termsFile && privacyFile ? { termsFile, privacyFile } : null;
}

function fallbackSwitchLinks(file: string | null): LegalSwitchLinks | null {
  // Giữ cặp liên kết theo đúng phiên bản đang đọc (1.0 người dùng đã đồng ý, 1.1 hiện hành).
  const version = /^(?:terms|privacy)-(v1-[01])\.md$/.exec(file ?? '')?.[1];
  return version ? { termsFile: `terms-${version}.md`, privacyFile: `privacy-${version}.md` } : null;
}

function failureSnapshot(file: string | null, failure: AccountFailure): ReaderSnapshot {
  if (failure.code === 'ERR_NOT_FOUND') {
    return {
      status: 'not_found',
      file,
      document: null,
      pdf: null,
      errorMessage: 'Không tìm thấy văn bản pháp lý được yêu cầu.',
    };
  }
  return {
    status: 'error',
    file,
    document: null,
    pdf: null,
    errorMessage: accountErrorMessage(failure.code),
  };
}

function readySnapshot(file: string, markdown: string): ReaderSnapshot {
  return {
    status: 'ready',
    file,
    document: parseLegalMarkdown(markdown),
    pdf: resolveLegalPdfHref(file),
    errorMessage: null,
  };
}

function initialSnapshot(explicitFile: string | null, invalidParam: boolean): ReaderSnapshot {
  if (invalidParam) {
    return {
      status: 'invalid',
      file: null,
      document: null,
      pdf: null,
      errorMessage: 'Đường dẫn văn bản pháp lý không hợp lệ.',
    };
  }
  return { status: 'loading', file: explicitFile, document: null, pdf: null, errorMessage: null };
}

async function fetchMarkdownSnapshot(
  file: string,
  fetchLegalMarkdown: FetchLegalMarkdown,
): Promise<ReaderSnapshot> {
  const result = await fetchLegalMarkdown(file);
  return result.ok ? readySnapshot(file, result.data) : failureSnapshot(file, result);
}

async function fetchCurrentSwitchLinks(fetchCurrentLegal: FetchCurrentLegal) {
  const result = await fetchCurrentLegal();
  const parsed = result.ok ? parseCurrentLegal(result.data) : null;
  const links = parsed ? toSwitchLinks(parsed) : null;
  return { result, links };
}

export function useLegalDocumentReader({
  fileParam,
  docParam,
  fetchCurrentLegal,
  fetchLegalMarkdown,
}: {
  fileParam: unknown;
  docParam?: unknown;
  fetchCurrentLegal: FetchCurrentLegal;
  fetchLegalMarkdown: FetchLegalMarkdown;
}): LegalReaderState {
  const hasParam = typeof fileParam === 'string' && fileParam.length > 0;
  const explicitFile = hasParam ? parseLegalFileParam(fileParam) : null;
  const invalidParam = hasParam && explicitFile === null;
  const normalizedDoc = docParam === 'privacy' ? 'privacy' : 'terms';
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${explicitFile ?? ''}:${invalidParam ? '1' : '0'}:${normalizedDoc}:${attempt}`;
  const [loaded, setLoaded] = useState<LoadedRecord | null>(null);
  const [switchLinks, setSwitchLinks] = useState<LegalSwitchLinks | null>(null);

  useEffect(() => {
    let active = true;
    const linksPromise = fetchCurrentSwitchLinks(fetchCurrentLegal).then((outcome) => {
      if (active && outcome.links) setSwitchLinks(outcome.links);
      return outcome;
    });

    if (explicitFile) {
      void fetchMarkdownSnapshot(explicitFile, fetchLegalMarkdown).then((snapshot) => {
        if (active) setLoaded({ key: requestKey, snapshot });
      });
    } else if (!invalidParam) {
      void linksPromise.then(async ({ result, links }) => {
        if (!active) return;
        if (!links) {
          const code = result.ok ? 'UNKNOWN' : result.code;
          setLoaded({ key: requestKey, snapshot: failureSnapshot(null, { ok: false, code }) });
          return;
        }
        const target = normalizedDoc === 'privacy' ? links.privacyFile : links.termsFile;
        const snapshot = await fetchMarkdownSnapshot(target, fetchLegalMarkdown);
        if (active) setLoaded({ key: requestKey, snapshot });
      });
    }

    return () => {
      active = false;
    };
  }, [explicitFile, invalidParam, normalizedDoc, requestKey, fetchCurrentLegal, fetchLegalMarkdown]);

  const snapshot = loaded?.key === requestKey ? loaded.snapshot : initialSnapshot(explicitFile, invalidParam);

  return {
    ...snapshot,
    switchLinks: switchLinks ?? fallbackSwitchLinks(snapshot.file),
    retry: () => setAttempt((count) => count + 1),
  };
}
