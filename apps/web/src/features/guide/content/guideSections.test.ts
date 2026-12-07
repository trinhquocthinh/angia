import { describe, expect, it } from 'vitest';
import type { GuideSection } from '../domain/guideTypes';
import { GUIDE_ROLE_OPTIONS, guideRoleSummary, guideSectionsForRole } from './guideSections';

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
  'khuyến nghị',
  'tư vấn y khoa',
];

function collectOneSectionText(section: GuideSection): string {
  return [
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
  ].join(' ');
}

function collectSectionText(role: 'owner' | 'co_manager' | 'member'): string {
  return guideSectionsForRole(role).map(collectOneSectionText).join(' ');
}

describe('guideSectionsForRole', () => {
  it('TC-866: guideRoleSummary trả mô tả vai trò động khớp GUIDE_ROLE_OPTIONS cho 3 vai trò', () => {
    expect(GUIDE_ROLE_OPTIONS).toHaveLength(3);
    for (const option of GUIDE_ROLE_OPTIONS) {
      expect(option.summary.length).toBeGreaterThan(20);
      expect(guideRoleSummary(option.role)).toBe(option.summary);
    }
    expect(guideRoleSummary('owner')).toContain('Trao quyền Chủ hộ');
    expect(guideRoleSummary('owner')).toContain('Xoá nhà');
    expect(guideRoleSummary('co_manager')).toContain('trừ Trao quyền Chủ hộ và Xoá nhà');
    expect(guideRoleSummary('member')).toContain('tự ghi mục Đau nhức');
  });

  it('TC-866: Chủ hộ và Đồng quản lý có đủ 5 mục, 12 mục lục hồ sơ và quy trình che giấy tờ', () => {
    const owner = guideSectionsForRole('owner');
    const coManager = guideSectionsForRole('co_manager');

    expect(owner).toHaveLength(5);
    expect(coManager).toHaveLength(5);

    const today = owner[0]!;
    expect(today.id).toBe('buoc-1-hom-nay');
    expect(today.tocTitle).toBe('Liều trong tuần');
    expect(today.steps[0]?.title).toBe('Theo dõi lịch thuốc cả tuần');
    expect(collectOneSectionText(today)).toContain('Hủy xác nhận');
    expect(collectOneSectionText(today)).toContain('chấm điểm');

    const profiles = owner[1]!;
    expect(profiles.id).toBe('buoc-2-ho-so');
    expect(profiles.meta).toBe('12 mục theo dõi');
    expect(profiles.tocTitle).toBe('Hồ sơ & 12 mục');
    expect(profiles.highlights).toHaveLength(12);
    expect(profiles.highlights?.[0]?.label).toBe('1. Thuốc đang dùng');
    expect(profiles.highlights?.[0]?.detail).toContain('nhật ký liều Khi cần');
    expect(profiles.highlights?.[4]?.label).toBe('5. Nhiệt độ');
    expect(profiles.highlights?.[4]?.detail).not.toContain('Khi cần');
    expect(profiles.highlights?.[11]?.label).toBe('12. Người giám hộ');
    const profilesText = collectOneSectionText(profiles);
    expect(profilesText).toContain('Liên kết và đồng ý');
    expect(profilesText).toContain('Tóm tắt đi khám');

    const docsText = collectOneSectionText(owner[2]!);
    expect(docsText).toContain('Tự động nhận diện');
    expect(docsText).toContain('Xét nghiệm');
    expect(docsText).toContain('Máy đo cá nhân');
    expect(docsText).toContain('Nắn giấy');
    expect(docsText).toContain('Gợi ý vùng che');
    expect(docsText).toContain('Gửi tự động nhận diện');
    expect(docsText).toContain('Tôi tự nhập');
    expect(docsText).toContain('Giấy tờ chờ duyệt');
    expect(docsText).toContain('XOÁ');
    expect(collectOneSectionText(owner[4]!)).toContain('Cài đặt thông báo');
  });

  it('TC-866: phân tách rõ mục Nhà và Tài khoản giữa Chủ hộ và Đồng quản lý', () => {
    const owner = guideSectionsForRole('owner');
    const coManager = guideSectionsForRole('co_manager');

    const ownerHousehold = owner[3]!;
    const coManagerHousehold = coManager[3]!;
    expect(ownerHousehold.id).toBe('buoc-4-nha');
    expect(ownerHousehold.highlights).toHaveLength(4);
    const ownerHouseText = collectOneSectionText(ownerHousehold);
    expect(ownerHouseText).toContain('Trao quyền Chủ hộ');
    expect(ownerHouseText).toContain('Xoá nhà');
    expect(ownerHouseText).toContain('Quản trị Quyền Chủ hộ & Pháp lý nhà');
    expect(ownerHouseText).toContain('24 giờ');

    expect(coManagerHousehold.id).toBe('buoc-4-nha');
    expect(coManagerHousehold.highlights).toHaveLength(4);
    const coHouseText = collectOneSectionText(coManagerHousehold);
    expect(coHouseText).toContain('Đặt lại mật khẩu');
    expect(coHouseText).toContain('Gỡ khỏi nhà');
    expect(coHouseText).toContain('Rời nhà');
    const coHouseLower = coHouseText.toLowerCase();
    expect(coHouseLower).not.toContain('trao quyền chủ hộ');
    expect(coHouseLower).not.toContain('xoá nhà');
    expect(coHouseLower).not.toContain('xóa nhà');

    const ownerAccount = owner[4]!;
    const coAccount = coManager[4]!;
    expect(ownerAccount.id).toBe('buoc-5-tai-khoan');
    expect(ownerAccount.tocTitle).toBe('Thông báo & Quyền dữ liệu');
    expect(coAccount.id).toBe('buoc-5-tai-khoan');
    expect(coAccount.tocTitle).toBe('Thông báo & Quyền dữ liệu');
    expect(ownerAccount.steps[0]?.tip).toContain('Trao quyền Chủ hộ');
    expect(ownerAccount.steps[0]?.tip).toContain('Xoá nhà');
    expect(coAccount.steps[0]?.tip).toContain('người giám hộ duy nhất');
    expect((coAccount.steps[0]?.tip ?? '').toLowerCase()).not.toContain('xoá nhà');
    expect((coAccount.steps[0]?.tip ?? '').toLowerCase()).not.toContain('xóa nhà');
  });

  it('TC-866: Thành viên có 3 mục với 8 điểm Hồ sơ của tôi, tự ghi Đau nhức và đồng thuận đúng luồng', () => {
    const member = guideSectionsForRole('member');
    expect(member.map((section) => section.id)).toEqual(['member-today', 'member-profile', 'member-account']);

    const todayText = collectOneSectionText(member[0]!);
    expect(todayText).toContain('Đã dùng');
    expect(todayText).toContain('Hủy xác nhận');
    expect(todayText).toContain('Cài đặt thông báo');
    expect(todayText).toContain('AN GEN');

    const profile = member[1]!;
    expect(profile.highlights).toHaveLength(8);
    expect(profile.highlights?.[0]?.detail).toContain('nhật ký liều Khi cần');
    expect(profile.highlights?.[5]?.detail).not.toContain('Khi cần');
    expect(profile.highlights?.[6]?.label).toBe('7. Đau nhức (tự ghi được)');
    expect(profile.highlights?.[7]?.label).toBe('8. Phạm vi riêng tư');
    const profileText = collectOneSectionText(profile);
    expect(profileText).toContain('Liên kết và đồng ý');
    expect(profileText).toContain('1–10');

    const accountText = collectOneSectionText(member[2]!);
    expect(accountText).toContain('Quản lý liên kết hồ sơ');
    expect(accountText).toContain('Đồng thuận lưu thông tin sức khỏe');
    expect(accountText).toContain('Rút đồng thuận');
    expect(accountText).toContain('Gỡ liên kết');
    expect(accountText).toContain('Tải dữ liệu của tôi');
    expect(accountText).toContain('Rời nhà');
    expect(accountText).toContain('Xoá tài khoản');

    for (const role of ['owner', 'co_manager', 'member'] as const) {
      const fullText = collectSectionText(role);
      expect(fullText).not.toContain('/?view=profiles');
      expect(fullText).not.toContain('/notifications');
    }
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

  it('BR-033 / BR-063: nội dung và tóm tắt vai trò không chứa từ ngữ đánh giá y tế hoặc chẩn đoán', () => {
    const roleOptionText = GUIDE_ROLE_OPTIONS.flatMap((o) => [o.label, o.shortLabel, o.summary])
      .join(' ')
      .toLowerCase();
    for (const word of FORBIDDEN_MEDICAL_WORDS) {
      expect(roleOptionText).not.toContain(word);
    }
    for (const role of ['owner', 'co_manager', 'member'] as const) {
      const text = collectSectionText(role).toLowerCase();
      for (const word of FORBIDDEN_MEDICAL_WORDS) {
        expect(text).not.toContain(word);
      }
    }
  });
});
