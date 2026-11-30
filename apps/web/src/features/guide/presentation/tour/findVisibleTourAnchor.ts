import type { TourAnchor } from '../../domain/tourSteps';

const TOUR_ANCHOR_SELECTORS: Record<Exclude<TourAnchor, null>, string> = {
  'today-workspace': '.today-shell, .profile-home-shell',
  'profiles-create': 'a[href="/profiles/new"]',
  'profile-directory': 'nav[aria-label="Mục lục sức khỏe"], .profile-bento-card, .profile-home-shell',
  'documents-upload': 'a[href="/upload"]',
  'household-invite': 'a[href="/family/invite"]',
  'nav-account': 'button[aria-label="Tài khoản"]',
  'self-profile-tabs': 'nav[aria-label="Các mục hồ sơ của tôi"], .profile-bento-card, .profile-home-shell',
  'nav-notifications': 'a[href="/notifications"], button[aria-label="Tài khoản"]',
};

function findVisibleBySelector(selector: string, root: ParentNode = document): Element | null {
  const parts = selector
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  for (const part of parts) {
    const nodes = root.querySelectorAll(part);
    for (const node of nodes) {
      if (node.getClientRects().length > 0) return node;
    }
  }
  return null;
}

export function findVisibleTourAnchor(
  anchor: TourAnchor,
  selectorOverride?: string,
  root: ParentNode = document,
): Element | null {
  if (anchor === null) return null;
  return findVisibleBySelector(selectorOverride ?? TOUR_ANCHOR_SELECTORS[anchor], root);
}
