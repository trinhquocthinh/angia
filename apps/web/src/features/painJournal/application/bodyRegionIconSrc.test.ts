import { bodyRegions, type BodyRegion } from '@angia/contracts';
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bodyRegionIconSrc, shouldMirrorBodyRegionIcon } from './bodyRegionIconSrc';

describe('Bộ icon 3D cho đủ 21 bộ phận cơ thể trong Sổ đau nhức', () => {
  it('mỗi BodyRegion trong contracts đều có đúng 1 tệp SVG tồn tại trong public/images/pain-regions', () => {
    const regions = Object.keys(bodyRegions) as BodyRegion[];
    expect(regions).toHaveLength(21);
    for (const region of regions) {
      const src = bodyRegionIconSrc(region);
      expect(src).toBe(`/images/pain-regions/${region}.svg`);
      expect(existsSync(new URL(`../../../../public${src}`, import.meta.url))).toBe(true);
    }
  });

  it('chỉ lật ngang icon đối xứng khi chọn bên trái', () => {
    expect(shouldMirrorBodyRegionIcon('left')).toBe(true);
    expect(shouldMirrorBodyRegionIcon('right')).toBe(false);
    expect(shouldMirrorBodyRegionIcon('center')).toBe(false);
  });
});
