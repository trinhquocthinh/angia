export interface SectionTop {
  id: string;
  top: number;
}

export interface ScrollMetrics {
  viewportHeight: number;
  scrollY: number;
  scrollHeight: number;
  anchorOffset?: number;
}

const DEFAULT_ANCHOR_OFFSET = 140;
const BOTTOM_EPSILON = 24;

export function pickActiveSectionId(sections: readonly SectionTop[], metrics: ScrollMetrics): string {
  const first = sections[0];
  if (!first) return '';

  const reachedBottom =
    metrics.scrollY > 0 &&
    Math.ceil(metrics.scrollY + metrics.viewportHeight) >= metrics.scrollHeight - BOTTOM_EPSILON;
  if (reachedBottom) {
    let lastVisibleId: string | null = null;
    for (const section of sections) {
      if (section.top < metrics.viewportHeight) lastVisibleId = section.id;
    }
    if (lastVisibleId !== null) return lastVisibleId;
  }

  const anchorOffset = metrics.anchorOffset ?? DEFAULT_ANCHOR_OFFSET;
  let activeId = first.id;
  for (const section of sections) {
    if (section.top <= anchorOffset) activeId = section.id;
  }
  return activeId;
}
