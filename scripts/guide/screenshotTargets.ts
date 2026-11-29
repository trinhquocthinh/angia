import type {
  GuideScreenshotSlug,
  GuideViewport,
} from '../../apps/web/src/features/guide/domain/guideTypes.js';
import type { TourRole } from '../../apps/web/src/features/guide/domain/tourRole.js';

export const GUIDE_SAMPLE_PROFILE_IDS = {
  mother: '11111111-1111-4111-8111-111111111111',
  father: '22222222-2222-4222-8222-222222222222',
  grandma: '33333333-3333-4333-8333-333333333333',
  child: '44444444-4444-4444-8444-444444444444',
} as const;

export const GUIDE_VIEWPORTS: Record<GuideViewport, { width: number; height: number }> = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844 },
};

export interface ScreenshotTarget {
  slug: GuideScreenshotSlug;
  path: string;
  role: TourRole;
  waitForText: string;
  clickButtonName?: string;
  dismissUploadReminder?: boolean;
}

export const SCREENSHOT_TARGETS: readonly ScreenshotTarget[] = [
  {
    slug: 'today',
    path: '/',
    role: 'owner',
    waitForText: 'Amlodipin',
    clickButtonName: 'Mẹ',
  },
  {
    slug: 'profiles',
    path: '/?view=profiles',
    role: 'owner',
    waitForText: 'Hồ sơ gia đình',
  },
  {
    slug: 'profile-directory',
    path: `/profiles/${GUIDE_SAMPLE_PROFILE_IDS.mother}`,
    role: 'owner',
    waitForText: 'Mục lục sức khỏe',
  },
  {
    slug: 'upload',
    path: '/upload',
    role: 'owner',
    waitForText: 'Thêm giấy tờ',
    dismissUploadReminder: true,
  },
  {
    slug: 'review',
    path: '/review',
    role: 'owner',
    waitForText: 'Giấy tờ chờ duyệt',
  },
  {
    slug: 'household',
    path: '/family/home',
    role: 'owner',
    waitForText: 'Gia đình An Gia',
  },
  {
    slug: 'my-profile',
    path: '/my-profile',
    role: 'member',
    waitForText: 'Hồ sơ của tôi',
  },
  {
    slug: 'account',
    path: '/account',
    role: 'owner',
    waitForText: 'Tài khoản',
  },
];

export function screenshotFilename(slug: GuideScreenshotSlug, viewport: GuideViewport): string {
  return `${slug}-${viewport}.png`;
}
