import { useContext, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useScrollActiveTab } from '@src/features/measurements/presentation/components/useScrollActiveTab';
import {
  ProfileSectionIcon,
  type ProfileSectionIconName,
} from '@src/features/profiles/presentation/components/ProfileSectionIcon';
import { TextSizeContext } from '@src/shared/accessibility/TextSizeContext';
import { selfSections, type SelfSectionKey } from '../application/selfSections';

const SELF_ICONS: Record<SelfSectionKey, ProfileSectionIconName> = {
  today: 'medication',
  revisits: 'event',
  timeline: 'history',
  health: 'monitor_heart',
  'lab-results': 'science',
  temperatures: 'thermostat',
  pain: 'accessibility_new',
};

const ELDER_PRIMARY_SECTIONS: ReadonlySet<SelfSectionKey> = new Set(['today', 'revisits', 'health']);

export function SelfTabs({ active, showsVitals }: { active: SelfSectionKey; showsVitals: boolean }) {
  const navRef = useScrollActiveTab(active);
  const textSize = useContext(TextSizeContext);
  const [expanded, setExpanded] = useState(false);
  const all = selfSections(showsVitals);
  const simplified = Boolean(textSize?.largeText) && !expanded && ELDER_PRIMARY_SECTIONS.has(active);
  const visible = simplified ? all.filter((item) => ELDER_PRIMARY_SECTIONS.has(item.key)) : all;
  return (
    <nav ref={navRef} aria-label="Các mục hồ sơ của tôi" className="profile-self-rail">
      {visible.map((item) => (
        <Link
          key={item.key}
          to="/my-profile"
          search={item.key === 'today' ? {} : { section: item.key }}
          activeOptions={{ exact: true, includeSearch: true }}
          viewTransition={false}
          aria-current={item.key === active ? 'page' : undefined}
          className="profile-bento-tile"
        >
          {item.key === active && <span className="profile-bento-tile-dot" aria-hidden="true" />}
          <ProfileSectionIcon name={SELF_ICONS[item.key]} size={40} eager />
          <span className="profile-bento-tile-label">{item.label}</span>
        </Link>
      ))}
      {simplified && visible.length < all.length && (
        <button type="button" onClick={() => setExpanded(true)} className="profile-bento-tile cursor-pointer">
          <span className="profile-bento-tile-label">Xem thêm ({all.length - visible.length})</span>
        </button>
      )}
    </nav>
  );
}
