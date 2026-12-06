import { apiClient } from '@src/shared/api/apiClient';

// BR-089: chỉ 2 khóa trợ năng không chứa PII được giữ lại qua Clear-Site-Data "storage".
const KEPT_PREFS: Record<string, readonly string[]> = {
  'angia-large-text': ['true', 'false'],
  'angia-theme': ['light', 'dark', 'system'],
};

function snapshotAccessibilityPrefs(): [string, string][] {
  try {
    return Object.entries(KEPT_PREFS).flatMap(([key, allowed]) => {
      const value = localStorage.getItem(key);
      return value && allowed.includes(value) ? [[key, value] as [string, string]] : [];
    });
  } catch {
    return [];
  }
}

function restoreAccessibilityPrefs(prefs: [string, string][]) {
  try {
    for (const [key, value] of prefs) localStorage.setItem(key, value);
  } catch {
    // Trình duyệt chặn storage: bỏ qua im lặng.
  }
}

const LOGOUT_TIMEOUT_MS = 15_000;
const PUSH_CLEANUP_TIMEOUT_MS = 2_000;
const LOGOUT_ERROR = 'Không thể đăng xuất. Vui lòng thử lại.';

// Clear-Site-Data "storage" gỡ service worker giữa chừng: promise push có thể không bao giờ settle.
function withinTime(task: Promise<unknown>, ms: number): Promise<unknown> {
  return Promise.race([task, new Promise((resolve) => setTimeout(resolve, ms))]);
}

async function postLogout(csrfToken: string, client: typeof apiClient) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LOGOUT_TIMEOUT_MS);
  try {
    const { response } = await client.POST('/api/auth/logout', {
      headers: { 'X-CSRF-Token': csrfToken },
      signal: controller.signal,
    });
    return response;
  } catch {
    throw new Error(LOGOUT_ERROR);
  } finally {
    clearTimeout(timer);
  }
}

export async function logoutSession(csrfToken: string, client = apiClient): Promise<void> {
  if (!csrfToken) throw new Error(LOGOUT_ERROR);
  const prefs = snapshotAccessibilityPrefs();
  const response = await postLogout(csrfToken, client);
  if (response.status !== 401 && !response.ok) throw new Error(LOGOUT_ERROR);
  restoreAccessibilityPrefs(prefs);
  const cleanup = import('@src/features/pushSubscriptions/infrastructure/clearBrowserPushNotifications').then(
    ({ clearBrowserPushNotifications }) => clearBrowserPushNotifications(),
  );
  await withinTime(cleanup, PUSH_CLEANUP_TIMEOUT_MS).catch(() => undefined);
}
