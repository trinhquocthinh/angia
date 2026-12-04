import { useEffect } from 'react';
import { useSearch } from '@tanstack/react-router';
import { useLegalDocumentReader, type LegalReaderState } from '../../application/useLegalDocumentReader';
import type { LegalSection } from '../../domain/parseLegalMarkdown';
import { fetchCurrentLegal } from '../../infrastructure/fetchCurrentLegal';
import { fetchLegalMarkdown } from '../../infrastructure/fetchLegalMarkdown';
import { LegalReaderBlocks } from './LegalReaderBlocks';
import { LegalReaderHeader } from './LegalReaderHeader';
import './legal-reader.css';
import './legal-reader-article.css';
import './legal-reader-print.css';

const FALLBACK_TITLE = 'Văn bản pháp lý AN GEN';

function LegalReaderToc({ sections }: { sections: LegalSection[] }) {
  if (sections.length === 0) return null;
  return (
    <details className="legal-reader-toc legal-reader-no-print">
      <summary className="legal-reader-toc-summary">Mục lục ({sections.length} mục)</summary>
      <nav aria-label="Mục lục văn bản">
        <ol className="legal-reader-toc-list">
          {sections.map((section) => (
            <li key={section.id}>
              <a className="legal-reader-toc-link" href={`#${section.id}`}>
                {section.label}
              </a>
            </li>
          ))}
        </ol>
      </nav>
    </details>
  );
}

function LegalReaderBody({ reader }: { reader: LegalReaderState }) {
  if (reader.status === 'loading') {
    return (
      <p className="legal-reader-status" role="status" aria-busy="true">
        Đang tải văn bản pháp lý…
      </p>
    );
  }
  if (reader.status !== 'ready' || !reader.document) {
    return (
      <div className="legal-reader-alert" role="alert">
        <p>{reader.errorMessage}</p>
        {reader.status === 'error' && (
          <button type="button" className="legal-reader-btn legal-reader-btn-primary" onClick={reader.retry}>
            Thử lại
          </button>
        )}
      </div>
    );
  }
  return (
    <>
      <LegalReaderToc sections={reader.document.sections} />
      <LegalReaderBlocks blocks={reader.document.blocks} />
    </>
  );
}

export function LegalReaderPage() {
  const search = useSearch({ strict: false }) as { file?: unknown; doc?: unknown };
  const reader = useLegalDocumentReader({
    fileParam: search.file,
    docParam: search.doc,
    fetchCurrentLegal,
    fetchLegalMarkdown,
  });
  const heading = reader.document?.title ?? FALLBACK_TITLE;

  useEffect(() => {
    if (typeof document !== 'undefined') document.title = `${heading} — AN GEN`;
  }, [heading]);

  return (
    <div className="legal-reader-screen">
      <div className="legal-reader-container">
        <div className="legal-reader-card">
          <LegalReaderHeader
            title={heading}
            metadata={reader.document?.metadata ?? []}
            draftNotice={reader.document?.draftNotice ?? null}
            file={reader.status === 'ready' ? reader.file : null}
            pdf={reader.pdf}
            switchLinks={reader.switchLinks}
            onPrint={() => globalThis.print?.()}
          />
          <LegalReaderBody reader={reader} />
        </div>
      </div>
    </div>
  );
}
