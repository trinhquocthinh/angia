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

export async function logoutSession(csrfToken: string, client = apiClient): Promise<void> {
  if (!csrfToken) throw new Error('Không thể đăng xuất. Vui lòng thử lại.');
  const prefs = snapshotAccessibilityPrefs();
  const { response } = await client.POST('/api/auth/logout', { headers: { 'X-CSRF-Token': csrfToken } });
  if (response.status !== 401 && !response.ok) throw new Error('Không thể đăng xuất. Vui lòng thử lại.');
  restoreAccessibilityPrefs(prefs);
  await import('@src/features/pushSubscriptions/infrastructure/clearBrowserPushNotifications')
    .then(({ clearBrowserPushNotifications }) => clearBrowserPushNotifications())
    .catch(() => undefined);
}
