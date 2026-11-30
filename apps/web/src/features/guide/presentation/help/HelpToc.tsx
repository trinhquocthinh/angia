import type { GuideSection } from '../../domain/guideTypes';

interface HelpTocProps {
  sections: readonly GuideSection[];
  activeId: string;
  onSelectSection: (id: string) => void;
}

export function HelpToc({ sections, activeId, onSelectSection }: HelpTocProps) {
  return (
    <aside className="help-toc-aside">
      <div className="help-card help-toc-card">
        <div className="help-toc-header">
          <span className="help-toc-label">Mục lục các bước</span>
          <span className="help-toc-count">{sections.length} mục</span>
        </div>

        <nav aria-label="Mục lục hướng dẫn" className="help-toc-nav">
          {sections.map((section, index) => {
            const active = section.id === activeId;
            return (
              <a
                key={section.id}
                href={`#${section.id}`}
                aria-current={active ? 'location' : undefined}
                className={`help-toc-link${active ? ' help-toc-link-active' : ''}`}
                onClick={() => onSelectSection(section.id)}
              >
                <span className="help-toc-num" aria-hidden="true">
                  {index + 1}
                </span>
                <span className="help-toc-text">
                  <span className="help-toc-title">{section.tocTitle}</span>
                  <span
                    className={`help-toc-sub${section.tocTone === 'warning' ? ' help-toc-sub-warning' : ''}`}
                  >
                    {section.tocSubtitle}
                  </span>
                </span>
              </a>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
