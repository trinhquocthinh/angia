import { describe, expect, it } from 'vitest';
import { guideSectionsForRole } from '../../apps/web/src/features/guide/content/guideSections.js';
import { GUIDE_VIEWPORTS, SCREENSHOT_TARGETS, screenshotFilename } from './screenshotTargets.js';

describe('SCREENSHOT_TARGETS', () => {
  it('TC-866: mọi screenshotSlug từ guideSections đều có mục tiêu chụp cho cả desktop và mobile', () => {
    const targetBySlug = new Map(SCREENSHOT_TARGETS.map((target) => [target.slug, target]));
    const guideSlugs = [
      ...new Set(
        (['owner', 'co_manager', 'member'] as const).flatMap((role) =>
          guideSectionsForRole(role).flatMap((section) => section.steps.map((step) => step.screenshotSlug)),
        ),
      ),
    ];

    expect(guideSlugs.length).toBeGreaterThanOrEqual(8);
    expect(Object.keys(GUIDE_VIEWPORTS).sort()).toEqual(['desktop', 'mobile']);
    expect(GUIDE_VIEWPORTS.desktop).toEqual({ width: 1280, height: 800 });
    expect(GUIDE_VIEWPORTS.mobile).toEqual({ width: 390, height: 844 });

    for (const slug of guideSlugs) {
      const target = targetBySlug.get(slug);
      expect(target).toBeDefined();
      expect(target?.path.startsWith('/')).toBe(true);
      expect(screenshotFilename(slug, 'desktop')).toBe(`${slug}-desktop.png`);
      expect(screenshotFilename(slug, 'mobile')).toBe(`${slug}-mobile.png`);
    }
  });
});
