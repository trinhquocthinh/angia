import { expect, test, type Page } from '@playwright/test';
import { currentLegal } from './accountFixture.js';

const mainSession = {
  account: { id: 'acc-1', displayName: 'Lan', isSystemAdmin: false, healthProfileId: null },
  family: { id: 'fam-1', name: 'Nhà Lan', isOwner: true },
  role: 'main',
  csrfToken: 'csrf-t6',
  authMethod: 'local',
  hasLocalCredential: true,
  onboardingCompletedAt: '2026-11-28T12:00:00.000Z',
  emailStatus: { email: null, emailVerified: false, pendingEmail: null },
  features: { redactionSuggestions: false, localEnrollmentEnabled: false },
};

const unlinkedProfile = {
  id: 'prof-1',
  familyId: 'fam-1',
  displayName: 'Bố Hùng',
  birthYear: 1955,
  heightCm: null,
  weightKg: null,
  vitalsEnabled: true,
  consentConfirmedAt: '2026-11-28T12:00:00.000Z',
  consentConfirmedBy: 'acc-1',
  consentBasis: 'self',
  consentStatus: 'confirmed',
  consentSource: 'main_attested',
  consentRespondentName: 'Bố Hùng',
  createdAt: '2026-11-28T12:00:00.000Z',
  consentAction: null,
  consentConfirmedByName: 'Lan',
  hasLinkedAccount: false,
  latestBloodPressure: null,
  latestBloodGlucose: null,
};

async function mockCommonApi(page: Page) {
  await page.route('**/api/**', (r) =>
    r.fulfill({ status: 404, json: { error: { code: 'ERR_NOT_FOUND' } } }),
  );
  await page.route('**/api/legal/current', (r) => r.fulfill({ json: currentLegal }));
  await page.route('**/api/browser-policy', (r) => r.fulfill({ json: { blockInspect: false } }));
  await page.route('**/api/documents/review-queue', (r) =>
    r.fulfill({ json: { items: [], nextCursor: null } }),
  );
  await page.route('**/api/me/push-config', (r) =>
    r.fulfill({ json: { enabled: false, vapidPublicKey: null, registered: false } }),
  );
  await page.route('**/api/auth/google/pending-invite', (r) => {
    if (r.request().method() === 'GET') return r.fulfill({ json: { pending: null } });
    return r.fulfill({ status: 204, body: '' });
  });
}

test('SPEC-004: nhà 1 chủ hộ tick sẵn assignCreatorAsRecipient trên /profiles/new', async ({ page }) => {
  await mockCommonApi(page);
  const posted: Array<Record<string, unknown>> = [];
  await page.route('**/api/me', (r) => r.fulfill({ json: mainSession }));
  await page.route('**/api/family/members', (r) =>
    r.fulfill({
      json: {
        members: [
          { accountId: 'acc-1', displayName: 'Lan', role: 'main', isOwner: true, healthProfileId: null },
        ],
      },
    }),
  );
  await page.route('**/api/health-profiles/linkable-accounts', (r) =>
    r.fulfill({ json: [{ id: 'acc-1', displayName: 'Lan' }] }),
  );
  await page.route('**/api/health-profiles', (r) => {
    if (r.request().method() === 'GET') return r.fulfill({ json: [] });
    posted.push(r.request().postDataJSON() as Record<string, unknown>);
    return r.fulfill({ status: 201, json: unlinkedProfile });
  });

  await page.goto('/profiles/new');
  const assignBox = page.getByRole('checkbox', {
    name: /Gửi thông báo nhắc thuốc của hồ sơ này về máy của tôi \(Lan\)/,
  });
  await expect(assignBox).toBeChecked();
  const consentBox = page.getByRole('checkbox', { name: 'Tôi đã hỏi và được đồng ý' });
  await expect(consentBox).not.toBeChecked();

  await page.getByLabel('Tên thân mật').fill('Bố Hùng');
  await page.getByLabel('Năm sinh').fill('1955');
  await consentBox.check();
  await page.getByLabel('Ai đã đồng ý?').selectOption('self');
  await page.getByRole('button', { name: 'Tạo hồ sơ ngay', exact: true }).click();
  await expect.poll(() => posted.length).toBe(1);
  expect(posted[0]?.assignCreatorAsRecipient).toBe(true);
});

test('SPEC-040: Màn 4 chọn quyền, sinh 1-Link + Mã QR SVG cục bộ không gọi mạng ngoài', async ({ page }) => {
  await mockCommonApi(page);
  const rolesSent: string[] = [];
  await page.route('**/api/me', (r) => r.fulfill({ json: mainSession }));
  await page.route('**/api/health-profiles/linkable-accounts', (r) => r.fulfill({ json: [] }));
  await page.route('**/api/health-profiles', (r) => r.fulfill({ json: [unlinkedProfile] }));
  await page.route('**/api/health-profiles/prof-1/link-invitations', (r) => {
    const body = r.request().postDataJSON() as { role?: string };
    rolesSent.push(body.role ?? 'missing');
    return r.fulfill({
      status: 201,
      json: {
        url: `http://localhost:4173/link-invite#token=v1.role-${body.role ?? 'member'}`,
        expiresAt: '2099-12-01T00:00:00Z',
        role: body.role ?? 'member',
      },
    });
  });

  await page.goto('/profiles');
  await page.getByRole('button', { name: 'Tạo link liên kết tài khoản' }).click();
  await expect(page.getByRole('heading', { name: 'Mời Bố Hùng dùng trên điện thoại riêng' })).toBeVisible();
  await page.getByRole('radio', { name: /Người chăm sóc chính/ }).check();
  await page.getByRole('button', { name: 'Tạo link liên kết', exact: true }).click();

  await expect(page.getByRole('img', { name: 'Mã QR mời Bố Hùng' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Chia sẻ liên kết mời' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sao chép liên kết' })).toBeVisible();
  expect(rolesSent).toEqual(['main']);
});

async function mockMemberOneLinkFlow(page: Page) {
  await mockCommonApi(page);
  const state = { signedIn: false, joined: false, savedPendingKind: null as string | null };
  await page.route('**/api/me', (r) => {
    if (!state.signedIn) return r.fulfill({ status: 401, json: { error: { code: 'ERR_UNAUTHORIZED' } } });
    return r.fulfill({
      json: {
        account: {
          id: 'acc-2',
          displayName: 'Bố Hùng',
          isSystemAdmin: false,
          healthProfileId: state.joined ? 'prof-1' : null,
        },
        family: state.joined ? { id: 'fam-1', name: 'Nhà Lan', isOwner: false } : null,
        role: state.joined ? 'member' : null,
        csrfToken: 'csrf-member',
        authMethod: 'google',
        hasLocalCredential: false,
        onboardingCompletedAt: '2026-11-28T12:00:00.000Z',
        emailStatus: { email: 'bo@example.com', emailVerified: true, pendingEmail: null },
        features: { redactionSuggestions: false, localEnrollmentEnabled: false },
      },
    });
  });
  await page.route('**/api/auth/google/pending-invite', (r) => {
    if (r.request().method() === 'POST') {
      state.savedPendingKind = (r.request().postDataJSON() as { kind: string }).kind;
      return r.fulfill({ status: 204, body: '' });
    }
    return r.fulfill({ json: { pending: null } });
  });
  await page.route('**/api/auth/google/login', (r) => r.fulfill({ status: 200, body: 'google-oidc' }));
  await page.route('**/api/me/link-invitations/view', (r) =>
    r.fulfill({
      json: {
        profileName: 'Bố Hùng',
        inviterName: 'Lan',
        expiresAt: '2099-12-01T00:00:00Z',
        canAccept: true,
        reason: null,
        consentNote: null,
        role: 'member',
        willJoinFamily: true,
      },
    }),
  );
  await page.route('**/api/me/link-invitations/accept', (r) => {
    state.joined = true;
    return r.fulfill({
      json: { outcome: 'linked', profileId: 'prof-1', profileName: 'Bố Hùng', consentStatus: 'confirmed' },
    });
  });
  await page.route('**/api/me/reminders/week**', (r) =>
    r.fulfill({ json: { days: [], profileName: 'Bố Hùng', weekStart: '2026-12-07' } }),
  );
  return state;
}

test('SPEC-040/SPEC-088: Màn 5 người chưa đăng nhập lưu cookie Google, người đã đăng nhập xác nhận vào /me/week', async ({
  page,
}) => {
  const state = await mockMemberOneLinkFlow(page);

  // 1. Chưa đăng nhập: xóa fragment khỏi URL và hiện màn chào Màn 5.
  await page.goto('/link-invite#token=v1.one-link-secret');
  await expect(page.getByRole('heading', { name: 'Bạn nhận được lời mời tham gia AN GEN' })).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
  await page.getByRole('button', { name: 'Tiếp tục với Google' }).click();
  await expect(page).toHaveURL(/\/api\/auth\/google\/login$/);
  expect(state.savedPendingKind).toBe('profile_link');

  // 2. Đã đăng nhập chưa vào nhà: Màn 5 bắt tự tick checkbox BR-009 mới mở nút Đồng ý & Xem lịch thuốc.
  state.signedIn = true;
  await page.goto('/link-invite#token=v1.one-link-secret');
  await expect(
    page.getByRole('heading', { name: 'Lan mời bạn tham gia gia đình và nhận hồ sơ "Bố Hùng"' }),
  ).toBeVisible();
  const acceptBtn = page.getByRole('button', { name: 'Đồng ý & Xem lịch thuốc' });
  await expect(acceptBtn).toBeDisabled();
  await page.getByRole('checkbox', { name: /Tôi đã đọc và đồng ý/ }).check();
  await expect(acceptBtn).toBeEnabled();
  await acceptBtn.click();
  await expect(page).toHaveURL(/\/me\/week$/);
});
