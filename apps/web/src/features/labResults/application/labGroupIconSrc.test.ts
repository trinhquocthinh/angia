import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LAB_GROUPS } from './labCatalog';
import { labGroupIconSrc } from './labGroupIconSrc';

describe('Bộ icon 3D cho 10 nhóm kết quả xét nghiệm', () => {
  it('mỗi nhóm trong LAB_GROUPS đều có đúng 1 tệp SVG tồn tại trong public/images/lab-groups', () => {
    expect(LAB_GROUPS).toHaveLength(10);
    for (const group of LAB_GROUPS) {
      const src = labGroupIconSrc(group.id);
      expect(src).toBe(`/images/lab-groups/${group.id}.svg`);
      expect(existsSync(new URL(`../../../../public${src}`, import.meta.url))).toBe(true);
    }
  });
});
