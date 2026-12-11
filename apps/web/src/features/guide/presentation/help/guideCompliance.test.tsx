/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { forbiddenWords } from '@angia/contracts';
import { AccountHelpCard } from '@src/features/account/presentation/settings/AccountHelpCard';
import { GUIDE_ROLE_OPTIONS, guideSectionsForRole } from '../../content/guideSections';
import type { GuideScreenshotSlug, GuideViewport } from '../../domain/guideTypes';
import type { TourRole } from '../../domain/tourRole';

// Neo theo vị trí tệp test để chạy được cả từ gốc repo lẫn từ apps/web.
const webRoot = fileURLToPath(new URL('../../../../../', import.meta.url));
import { resolveTourSteps } from '../../application/resolveTourSteps';
import { tourStepsForRole } from '../../domain/tourSteps';
import { HelpPageView } from './HelpPageView';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    search,
    ...props
  }: ComponentProps<'a'> & { to: string; search?: Record<string, unknown> }) => {
    const query = search
      ? `?${new URLSearchParams(Object.entries(search).map(([k, v]) => [k, String(v)])).toString()}`
      : '';
    return <a {...props} href={`${to}${query}`} />;
  },
}));

const ROLES: readonly TourRole[] = ['owner', 'co_manager', 'member'];
const EXTRA_FORBIDDEN_WORDS =
  'xấu|bất thường|bình thường|ổn định|chẩn đoán|khuyến nghị|tư vấn y khoa|tư vấn điều trị|cần chú ý|báo động|sốt cao|ngừa bệnh'.split(
    '|',
  );
const ALL_FORBIDDEN_WORDS: readonly string[] = [...new Set([...forbiddenWords, ...EXTRA_FORBIDDEN_WORDS])];
const BR041_EXACT_WARNING = 'Đã tải lên thì không che lại được — che sai thì xóa chứng từ và tải lại.';
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const EXPECTED_DIMENSIONS: Record<GuideViewport, { width: number; height: number }> = {
  desktop: { width: 2560, height: 1600 },
  mobile: { width: 780, height: 1688 },
};
const EXPECTED_SLUGS: readonly GuideScreenshotSlug[] = [
  'today',
  'profiles',
  'profile-directory',
  'upload',
  'review',
  'household',
  'my-profile',
  'account',
];

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function findForbiddenTerms(text: string): string[] {
  const normalized = text.normalize('NFC').toLowerCase();
  return ALL_FORBIDDEN_WORDS.filter((word) => normalized.includes(word.normalize('NFC').toLowerCase()));
}

function collectGuideContentText(): string[] {
  const parts: string[] = GUIDE_ROLE_OPTIONS.flatMap((o) => [o.label, o.shortLabel, o.summary]);
  parts.push(
    ...resolveTourSteps('member', { hasTodayShell: false }).flatMap((step) => [step.title, step.body]),
  );
  for (const role of ROLES) {
    parts.push(...tourStepsForRole(role).flatMap((step) => [step.title, step.body]));
    for (const s of guideSectionsForRole(role)) {
      parts.push(s.badge, s.meta, s.tocTitle, s.tocSubtitle, s.title, s.description);
      parts.push(...(s.highlights ?? []).flatMap((h) => [h.label, h.detail]));
      if (s.callout) parts.push(s.callout.title, s.callout.body, s.callout.note ?? '');
      parts.push(
        ...s.steps.flatMap((st) => [
          st.title,
          st.summary,
          st.screenshotLabel,
          st.screenshotAlt,
          st.tip ?? '',
        ]),
      );
    }
  }
  return parts;
}

function renderHelpText(role: TourRole, hasFamily: boolean): string {
  return stripHtml(
    renderToStaticMarkup(
      <HelpPageView
        role={role}
        viewport="desktop"
        hasFamily={hasFamily}
        onSelectRole={vi.fn()}
        onSelectViewport={vi.fn()}
      />,
    ),
  );
}

describe('Tuân thủ BR-033, BR-041 & NFR-9 cho trang Hướng dẫn và Tour', () => {
  it('TC-863..TC-866 / BR-033 / BR-063 / SC18: toàn bộ nội dung Tour, /help và AccountHelpCard không chứa từ cấm', () => {
    const contentViolations = collectGuideContentText().flatMap((chunk) =>
      findForbiddenTerms(chunk).map((word) => `${word} in "${chunk}"`),
    );
    expect(contentViolations).toEqual([]);
    for (const role of ROLES) {
      for (const hasFamily of [true, false]) {
        expect(findForbiddenTerms(renderHelpText(role, hasFamily))).toEqual([]);
      }
    }
    for (const hasFamily of [true, false]) {
      const cardText = stripHtml(renderToStaticMarkup(<AccountHelpCard hasFamily={hasFamily} />));
      expect(findForbiddenTerms(cardText)).toEqual([]);
    }
  });

  it('TC-866 / BR-033 & BR-041: HelpPageView ở cả 3 vai trò hiển thị khối Nguyên tắc riêng tư & ranh giới y khoa', () => {
    for (const role of ROLES) {
      const text = renderHelpText(role, true);
      expect(text).toContain('Nguyên tắc riêng tư & ranh giới y khoa');
      expect(text).toContain('không đánh giá hay đưa ra lời khuyên y khoa');
      expect(text).toContain('không thay thế ý kiến của bác sĩ');
      expect(text).toContain('không lưu ảnh chưa che');
    }
  });

  it('TC-863..TC-866 / BR-041: Chủ hộ và Đồng quản lý đủ quy tắc che ảnh; Thành viên không có mục tải ảnh giấy tờ', () => {
    const requiredTokens = [
      'họ tên đầy đủ',
      'ngày sinh đầy đủ',
      'số điện thoại',
      'địa chỉ',
      'CCCD/BHYT',
      'mã bệnh nhân',
      'mã vạch/QR',
      'Nắn giấy',
      'Gợi ý vùng che',
      'Gửi tự động nhận diện',
      'Tôi tự nhập',
      'XOÁ',
    ];
    for (const role of ['owner', 'co_manager'] as const) {
      const docSection = guideSectionsForRole(role).find((section) => section.id === 'buoc-3-giay-to');
      expect(docSection?.callout?.tone).toBe('warning');
      expect(docSection?.callout?.body).toBe(BR041_EXACT_WARNING);
      const sectionText = JSON.stringify(docSection);
      for (const token of requiredTokens) expect(sectionText).toContain(token);
      expect(renderHelpText(role, true).split(BR041_EXACT_WARNING).length - 1).toBe(1);
      expect(tourStepsForRole(role)[4]?.body).toContain(
        'che thông tin cá nhân ngay trên máy trước khi tải lên',
      );
    }
    const memberSections = guideSectionsForRole('member');
    expect(memberSections.some((s) => s.id === 'buoc-3-giay-to')).toBe(false);
    expect(memberSections.flatMap((s) => s.steps).some((s) => s.screenshotSlug === 'upload')).toBe(false);
    expect(
      tourStepsForRole('member').some((s) => s.route === 'review' || s.anchor === 'documents-upload'),
    ).toBe(false);
  });

  it('TC-866 / 16 PNG minh họa: tồn tại đầy đủ, >10KB, chữ ký PNG chuẩn và IHDR 2x khớp 2560×1600 / 780×1688', () => {
    const guideDir = resolve(webRoot, 'public/images/guide');
    const guideSlugs = new Set(
      ROLES.flatMap((role) =>
        guideSectionsForRole(role).flatMap((section) => section.steps.map((step) => step.screenshotSlug)),
      ),
    );
    expect([...guideSlugs].sort()).toEqual([...EXPECTED_SLUGS].sort());

    let checkedCount = 0;
    for (const slug of EXPECTED_SLUGS) {
      for (const viewport of ['desktop', 'mobile'] as const) {
        const filePath = resolve(guideDir, `${slug}-${viewport}.png`);
        expect(existsSync(filePath), `Thiếu ảnh ${slug}-${viewport}.png`).toBe(true);
        const buf = readFileSync(filePath);
        expect(buf.byteLength).toBeGreaterThan(10_000);
        expect(buf.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
        expect(buf.subarray(12, 16).toString('ascii')).toBe('IHDR');
        expect(buf.readUInt32BE(16)).toBe(EXPECTED_DIMENSIONS[viewport].width);
        expect(buf.readUInt32BE(20)).toBe(EXPECTED_DIMENSIONS[viewport].height);
        checkedCount += 1;
      }
    }
    expect(checkedCount).toBe(16);
  });

  it('TC-866 / NFR-9: liên kết trong ProfileFooter đảm bảo chiều cao vùng chạm tối thiểu var(--size-button-height)', () => {
    const cssPath = resolve(webRoot, 'src/features/profiles/presentation/components/profile-footer.css');
    const css = readFileSync(cssPath, 'utf8');
    const blocks = [...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)];
    const hasTouchTargetHeight = blocks.some(([, selector, body]) => {
      if (!selector || !body) return false;
      const targetsFooterLink = selector.split(',').some((part) => part.trim() === '.profile-footer-links a');
      return targetsFooterLink && /min-height\s*:\s*var\(--size-button-height\)/.test(body);
    });
    expect(hasTouchTargetHeight).toBe(true);
  });
});
