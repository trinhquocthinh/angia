import { describe, expect, it } from 'vitest';
import { guideSectionsForRole } from './guideSections';

const VALID_SLUGS = new Set([
  'today',
  'profiles',
  'profile-directory',
  'upload',
  'review',
  'household',
  'my-profile',
  'account',
]);

const BR041_SENTENCE = 'Đã tải lên thì không che lại được — che sai thì xóa chứng từ và tải lại.';

const FORBIDDEN_MEDICAL_WORDS = [
  'tốt',
  'xấu',
  'bất thường',
  'bình thường',
  'ổn định',
  'cải thiện',
  'nặng',
  'đỡ',
  'nguy hiểm',
  'chẩn đoán',
];

function collectSectionText(role: 'owner' | 'co_manager' | 'member'): string {
  return guideSectionsForRole(role)
    .flatMap((section) => [
      section.badge,
      section.meta,
      section.tocTitle,
      section.tocSubtitle,
      section.title,
      section.description,
      section.callout?.title ?? '',
      section.callout?.body ?? '',
      section.callout?.note ?? '',
      ...(section.highlights ?? []).flatMap((item) => [item.label, item.detail]),
      ...section.steps.flatMap((step) => [
        step.title,
        step.summary,
        step.screenshotLabel,
        step.screenshotAlt,
        step.tip ?? '',
      ]),
    ])
    .join(' ');
}

describe('guideSectionsForRole', () => {
  it('TC-866: đủ mục theo 3 vai trò Chủ hộ (5 mục), Đồng quản lý (5 mục) và Thành viên (3 mục)', () => {
    const owner = guideSectionsForRole('owner');
    const coManager = guideSectionsForRole('co_manager');
    const member = guideSectionsForRole('member');

    expect(owner).toHaveLength(5);
    expect(coManager).toHaveLength(5);
    expect(member).toHaveLength(3);

    const ownerHousehold = owner[3]!;
    const coManagerHousehold = coManager[3]!;
    expect(ownerHousehold.description).toContain('Chủ hộ');
    expect(coManagerHousehold.description).not.toContain('trao quyền Chủ hộ');
    expect(coManagerHousehold.description).not.toContain('xoá nhà');

    expect(member.map((section) => section.id)).toEqual(['member-today', 'member-profile', 'member-account']);
  });

  it('TC-866: mọi bước trong cả 3 vai trò đều trỏ screenshotSlug hợp lệ', () => {
    for (const role of ['owner', 'co_manager', 'member'] as const) {
      const sections = guideSectionsForRole(role);
      for (const section of sections) {
        expect(section.steps.length).toBeGreaterThan(0);
        for (const step of section.steps) {
          expect(VALID_SLUGS.has(step.screenshotSlug)).toBe(true);
        }
      }
    }
  });

  it('TC-866 / BR-041: mục giấy tờ của Chủ hộ và Đồng quản lý có nguyên văn câu che ảnh trước khi tải lên', () => {
    for (const role of ['owner', 'co_manager'] as const) {
      const documentsSection = guideSectionsForRole(role)[2]!;
      expect(documentsSection.callout?.tone).toBe('warning');
      expect(documentsSection.callout?.body).toBe(BR041_SENTENCE);
    }
  });

  it('BR-033: nội dung trang Hướng dẫn không chứa từ ngữ đánh giá y tế hoặc chẩn đoán', () => {
    for (const role of ['owner', 'co_manager', 'member'] as const) {
      const text = collectSectionText(role).toLowerCase();
      for (const word of FORBIDDEN_MEDICAL_WORDS) {
        expect(text).not.toContain(word);
      }
    }
  });
});
