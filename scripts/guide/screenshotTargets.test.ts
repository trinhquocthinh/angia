import { describe, expect, it } from 'vitest';
import { forbiddenWords } from '@angia/contracts';
import { guideSectionsForRole } from '../../apps/web/src/features/guide/content/guideSections.js';
import {
  buildMeResponse,
  buildReminders,
  SAMPLE_DOCUMENTS,
  SAMPLE_FAMILY_MEMBERS,
  SAMPLE_PROFILES,
  SAMPLE_SELF_COURSES,
} from './guideScreenshotData.js';
import {
  GUIDE_SAMPLE_PROFILE_IDS,
  GUIDE_VIEWPORTS,
  SCREENSHOT_TARGETS,
  screenshotFilename,
} from './screenshotTargets.js';

const EXTRA_FORBIDDEN_WORDS = [
  'xấu',
  'bất thường',
  'bình thường',
  'ổn định',
  'chẩn đoán',
  'khuyến nghị',
  'tư vấn y khoa',
  'tư vấn điều trị',
  'cần chú ý',
  'báo động',
  'sốt cao',
  'ngừa bệnh',
] as const;

const ALL_FORBIDDEN_WORDS: readonly string[] = [...new Set([...forbiddenWords, ...EXTRA_FORBIDDEN_WORDS])];
const UUID_RE = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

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

  it('TC-866 / BR-033 & BR-041: dữ liệu mẫu chụp ảnh không chứa từ cấm và không lộ PII thật', () => {
    const payload = {
      profiles: SAMPLE_PROFILES,
      documents: SAMPLE_DOCUMENTS,
      selfCourses: SAMPLE_SELF_COURSES,
      familyMembers: SAMPLE_FAMILY_MEMBERS,
      reminders: Object.values(GUIDE_SAMPLE_PROFILE_IDS).map((profileId) =>
        buildReminders('2026-11-29', profileId),
      ),
      meResponses: (['owner', 'co_manager', 'member'] as const).map((role) => buildMeResponse(role)),
    };
    const serialized = JSON.stringify(payload);
    const normalized = serialized.normalize('NFC').toLowerCase();

    const matchedForbidden = ALL_FORBIDDEN_WORDS.filter((word) =>
      normalized.includes(word.normalize('NFC').toLowerCase()),
    );
    expect(matchedForbidden).toEqual([]);

    const emails = serialized.match(EMAIL_RE) ?? [];
    expect(emails.length).toBeGreaterThan(0);
    for (const email of emails) {
      expect(email.toLowerCase().endsWith('@angia.example')).toBe(true);
    }

    const withoutUuids = serialized.replace(UUID_RE, '');
    expect(withoutUuids).not.toMatch(/\b0[35789]\d{8}\b/);
    expect(withoutUuids).not.toMatch(/\b\d{12}\b/);
  });
});
