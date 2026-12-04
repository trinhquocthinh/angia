import { Link } from '@tanstack/react-router';
import type { LegalSwitchLinks } from '../../application/useLegalDocumentReader';
import type { LegalPdfTarget } from '../../domain/legalReaderPath';

function LegalReaderSwitcher({
  switchLinks,
  isTerms,
  isPrivacy,
}: {
  switchLinks: LegalSwitchLinks;
  isTerms: boolean;
  isPrivacy: boolean;
}) {
  return (
    <nav aria-label="Chọn văn bản pháp lý" className="legal-reader-switcher legal-reader-no-print">
      <Link
        to="/legal-view"
        search={{ file: switchLinks.termsFile }}
        aria-current={isTerms ? 'page' : undefined}
        className={`legal-reader-tab ${isTerms ? 'legal-reader-tab-active' : ''}`}
      >
        Điều khoản sử dụng
      </Link>
      <Link
        to="/legal-view"
        search={{ file: switchLinks.privacyFile }}
        aria-current={isPrivacy ? 'page' : undefined}
        className={`legal-reader-tab ${isPrivacy ? 'legal-reader-tab-active' : ''}`}
      >
        Chính sách quyền riêng tư
      </Link>
    </nav>
  );
}

function LegalReaderActions({
  file,
  pdf,
  onPrint,
}: {
  file: string;
  pdf: LegalPdfTarget | null;
  onPrint: () => void;
}) {
  return (
    <div className="legal-reader-actions legal-reader-no-print">
      {pdf && (
        <>
          <a
            className="legal-reader-btn legal-reader-btn-primary"
            href={pdf.href}
            target="_blank"
            rel="noopener noreferrer"
          >
            Mở bản PDF
          </a>
          <a
            className="legal-reader-btn legal-reader-btn-secondary"
            href={pdf.href}
            download={pdf.downloadName}
          >
            Tải PDF
          </a>
        </>
      )}
      <button type="button" className="legal-reader-btn legal-reader-btn-secondary" onClick={onPrint}>
        In văn bản
      </button>
      <a
        className="legal-reader-btn legal-reader-btn-ghost"
        href={`/legal/${file}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        Bản gốc (.md)
      </a>
    </div>
  );
}

export function LegalReaderHeader({
  title,
  metadata,
  draftNotice,
  file,
  pdf,
  switchLinks,
  onPrint,
}: {
  title: string;
  metadata: string[];
  draftNotice: string | null;
  file: string | null;
  pdf: LegalPdfTarget | null;
  switchLinks: LegalSwitchLinks | null;
  onPrint: () => void;
}) {
  const isPrivacy = file !== null && (file === switchLinks?.privacyFile || file.startsWith('privacy'));
  const isTerms =
    file !== null && !isPrivacy && (file === switchLinks?.termsFile || file.startsWith('terms'));

  return (
    <header className="legal-reader-header">
      <div className="legal-reader-brand-row">
        <div className="legal-reader-brand">
          <img className="legal-reader-logo" src="/logo.webp" alt="AN GEN" width={44} height={44} />
          <div>
            <p className="legal-reader-brand-name">AN GEN</p>
            <p className="legal-reader-brand-sub">Sổ sức khỏe gia đình</p>
          </div>
        </div>
        {switchLinks && (
          <LegalReaderSwitcher switchLinks={switchLinks} isTerms={isTerms} isPrivacy={isPrivacy} />
        )}
      </div>
      <h1 className="legal-reader-title">{title}</h1>
      {metadata.length > 0 && (
        <ul className="legal-reader-meta" aria-label="Thông tin phiên bản">
          {metadata.map((item) => (
            <li key={item} className="legal-reader-badge">
              {item}
            </li>
          ))}
        </ul>
      )}
      {draftNotice && (
        <p className="legal-reader-draft" role="note">
          {draftNotice}
        </p>
      )}
      {file && <LegalReaderActions file={file} pdf={pdf} onPrint={onPrint} />}
    </header>
  );
}
