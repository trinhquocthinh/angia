import { guideSectionsForRole } from '../../content/guideSections';
import type { GuideViewport } from '../../domain/guideTypes';
import type { TourRole } from '../../domain/tourRole';
import { HelpBoundaryNote } from './HelpBoundaryNote';
import { HelpHero } from './HelpHero';
import { HelpSectionCard } from './HelpSectionCard';
import { HelpToc } from './HelpToc';
import { useActiveHelpSection } from './useActiveHelpSection';
import './help.css';
import './help-toc.css';
import './help-media.css';
import './help-shots.css';

interface HelpPageViewProps {
  role: TourRole;
  viewport: GuideViewport;
  hasFamily: boolean;
  onSelectRole: (role: TourRole) => void;
  onSelectViewport: (viewport: GuideViewport) => void;
}

export function HelpPageView({
  role,
  viewport,
  hasFamily,
  onSelectRole,
  onSelectViewport,
}: HelpPageViewProps) {
  const sections = guideSectionsForRole(role);
  const { activeId, selectSection } = useActiveHelpSection(sections, role, viewport);

  return (
    <div className="help-page">
      <HelpHero role={role} hasFamily={hasFamily} onSelectRole={onSelectRole} />
      <div id="help-role-panel" role="tabpanel" aria-labelledby={`help-tab-${role}`} className="help-layout">
        <HelpToc sections={sections} activeId={activeId} onSelectSection={selectSection} />
        <div className="help-sections">
          {sections.map((section) => (
            <HelpSectionCard
              key={section.id}
              section={section}
              viewport={viewport}
              onSelectViewport={onSelectViewport}
            />
          ))}
        </div>
      </div>
      <HelpBoundaryNote />
    </div>
  );
}
