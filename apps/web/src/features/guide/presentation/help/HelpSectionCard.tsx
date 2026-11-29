import type {
  GuideCallout,
  GuideHighlight,
  GuideSection,
  GuideStep,
  GuideViewport,
} from '../../domain/guideTypes';
import { HelpScreenshotFrame } from './HelpScreenshotFrame';

interface HelpSectionCardProps {
  section: GuideSection;
  viewport: GuideViewport;
  onSelectViewport: (viewport: GuideViewport) => void;
}

function SectionHighlights({
  highlights,
  tocTitle,
}: {
  highlights: readonly GuideHighlight[];
  tocTitle: string;
}) {
  return (
    <ul className="help-highlights-grid" aria-label={`Các điểm chính mục ${tocTitle}`}>
      {highlights.map((item) => (
        <li key={item.label} className="help-highlight-item">
          <span className="help-highlight-label">{item.label}</span>
          <span className="help-highlight-detail">{item.detail}</span>
        </li>
      ))}
    </ul>
  );
}

function SectionCallout({ callout }: { callout: GuideCallout }) {
  return (
    <div role="note" className={`help-callout help-callout-${callout.tone}`} aria-label={callout.title}>
      <span className="help-callout-icon" aria-hidden="true">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      </span>
      <div className="help-callout-content">
        <p className="help-callout-title">{callout.title}</p>
        <p className="help-callout-body">{callout.body}</p>
        {callout.note && <p className="help-callout-note">{callout.note}</p>}
      </div>
    </div>
  );
}

export function HelpSectionCard({ section, viewport, onSelectViewport }: HelpSectionCardProps) {
  const isWarning = section.tocTone === 'warning';
  return (
    <article id={section.id} className={`help-card help-section${isWarning ? ' help-section-warning' : ''}`}>
      <div className="help-section-top">
        <span className={`help-section-badge${isWarning ? ' help-section-badge-warning' : ''}`}>
          {section.badge}
        </span>
        <span className="help-section-meta">{section.meta}</span>
      </div>
      <h2 className="auth-heading help-section-title">{section.title}</h2>
      <p className="help-section-desc">{section.description}</p>
      {section.highlights && section.highlights.length > 0 && (
        <SectionHighlights highlights={section.highlights} tocTitle={section.tocTitle} />
      )}
      {section.callout && <SectionCallout callout={section.callout} />}
      <div className="help-steps-list">
        {section.steps.map((step: GuideStep, index: number) => (
          <div key={step.id} className="help-step-block">
            <div className="help-step-header">
              <div className="help-step-title-row">
                <span className="help-step-num">Bước {index + 1}</span>
                <h3 className="help-step-title">{step.title}</h3>
              </div>
              <p className="help-step-summary">{step.summary}</p>
            </div>
            <HelpScreenshotFrame
              slug={step.screenshotSlug}
              label={step.screenshotLabel}
              alt={step.screenshotAlt}
              viewport={viewport}
              onSelectViewport={onSelectViewport}
              tip={step.tip}
            />
          </div>
        ))}
      </div>
    </article>
  );
}
