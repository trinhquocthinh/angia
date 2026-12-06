export type SeasonalNavIconId = 'today' | 'profiles' | 'documents' | 'household';

const NOEL_NAV_ICON_SRC: Record<SeasonalNavIconId, string> = {
  today: '/images/seasonal/noel/today.svg',
  profiles: '/images/seasonal/noel/profiles.svg',
  documents: '/images/seasonal/noel/documents.svg',
  household: '/images/seasonal/noel/household.svg',
};

/** Chọn đường dẫn icon Noel khi đang trong mùa lễ, ngược lại giữ nguyên icon mặc định. */
export function seasonalNavIconSrc(id: SeasonalNavIconId, season: boolean, fallback: string): string {
  return season ? NOEL_NAV_ICON_SRC[id] : fallback;
}
