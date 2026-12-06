import { describe, expect, it } from 'vitest';
import { seasonalNavIconSrc, type SeasonalNavIconId } from './seasonalNavIcon';

const CASES: ReadonlyArray<{ id: SeasonalNavIconId; expectedNoel: string; fallback: string }> = [
  {
    id: 'today',
    expectedNoel: '/images/seasonal/noel/today.svg',
    fallback: '/icons/mobile-nav-today-3d.png',
  },
  {
    id: 'profiles',
    expectedNoel: '/images/seasonal/noel/profiles.svg',
    fallback: '/icons/mobile-nav-profiles-3d.png',
  },
  {
    id: 'documents',
    expectedNoel: '/images/seasonal/noel/documents.svg',
    fallback: '/icons/mobile-nav-documents-3d.png',
  },
  {
    id: 'household',
    expectedNoel: '/images/seasonal/noel/household.svg',
    fallback: '/icons/mobile-nav-household-3d.png',
  },
];

describe('Chọn đường dẫn icon điều hướng theo mùa Noel', () => {
  it.each(CASES)('trả SVG Noel cho mục $id khi đang trong mùa lễ', ({ id, expectedNoel, fallback }) => {
    expect(seasonalNavIconSrc(id, true, fallback)).toBe(expectedNoel);
  });

  it.each(CASES)('trả đường dẫn mặc định cho mục $id khi ngoài mùa lễ', ({ id, fallback }) => {
    expect(seasonalNavIconSrc(id, false, fallback)).toBe(fallback);
  });
});
