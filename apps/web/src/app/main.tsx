import { capturePendingInvitation } from '@src/features/household/application/pendingHouseholdInvitation';
import { capturePendingProfileLinkToken } from '@src/features/profiles/application/pendingProfileLinkToken';
import { registerAccountNavigator } from '@src/shared/api/accountRedirectMiddleware';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { TextSizeProvider } from '@src/shared/accessibility/TextSizeProvider';
import { ThemeProvider } from '@src/shared/theme/ThemeProvider';
import { isConsentInvitationRoute } from '@src/features/auth/application/isConsentInvitationRoute';
import { prefetchCurrentSession } from '@src/features/auth/application/prefetchCurrentSession';
import { fetchCurrentSession } from '@src/features/auth/infrastructure/fetchCurrentSession';
// Nạp sớm để bắt `beforeinstallprompt` của Android ngay khi trang tải, trước khi mở trang Thông báo.
import '@src/features/pushSubscriptions/infrastructure/browserInstallPrompt';
import { hideSplash } from './hideSplash';
import { ignoreSkippedViewTransitions } from './ignoreSkippedViewTransitions';
import { routeTree } from './routeTree.gen';
import './styles.css';
import { fetchBrowserPolicy } from '@src/shared/security/fetchBrowserPolicy';
import { initGoogleAnalytics } from '@src/shared/analytics/googleAnalytics';
import { blockInspectShortcuts } from './blockInspectShortcuts';
import { closeDialogOnBackdrop } from './closeDialogOnBackdrop';

capturePendingInvitation(window.location, window.history);
capturePendingProfileLinkToken(window.location, window.history);
closeDialogOnBackdrop(document);
const queryClient = new QueryClient();
// Design §11.4.1: chuyển trang mờ dần qua View Transitions; trình duyệt không hỗ trợ thì đổi trang tức thì.
ignoreSkippedViewTransitions();
const router = createRouter({ routeTree, defaultViewTransition: true });
registerAccountNavigator((to) => router.navigate({ to, replace: true }));

let trackPageView: ((location: Location) => void) | null = null;
router.subscribe('onResolved', () => {
  trackPageView?.(window.location);
});

// Runtime cấu hình do API cung cấp: cùng một image vẫn tách môi trường SIT/Prod cho Inspect và GA4.
void fetchBrowserPolicy()
  .then((config) => {
    blockInspectShortcuts(config.blockInspect);
    if (config.gaMeasurementId) {
      const analytics = initGoogleAnalytics(config.gaMeasurementId);
      trackPageView = analytics.trackPageView;
      analytics.trackPageView(window.location);
    }
  })
  .catch(() => {});
// Trang mời đồng thuận không cần phiên (SessionBoundary bỏ qua AuthBoundary) nên không gọi /api/me.
if (!isConsentInvitationRoute(window.location.pathname)) {
  void prefetchCurrentSession(queryClient, fetchCurrentSession);
}

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
  // Số ảnh vừa gửi từ /upload để Trang chủ hiển thị thông báo (không đưa vào URL).
  interface HistoryState {
    uploadedCount?: number;
    deletedDocument?: boolean;
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Không tìm thấy phần tử #root');

createRoot(rootElement).render(
  <StrictMode>
    <TextSizeProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ThemeProvider>
    </TextSizeProvider>
  </StrictMode>,
);
hideSplash();
