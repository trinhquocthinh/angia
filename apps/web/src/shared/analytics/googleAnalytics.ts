import { type AnalyticsLocationInput, sanitizeAnalyticsLocation } from './sanitizeAnalyticsLocation';

const GA_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]{4,20}$/;

// Không đặt cookie _ga khi chưa có cơ chế xin đồng ý; GA4 chỉ nhận ping không cookie.
const CONSENT_DENIED = {
  analytics_storage: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
} as const;

type ScriptNodeLike = {
  async: boolean;
  src: string;
  dataset: Record<string, string | undefined>;
};

type AnalyticsWindowLike = {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
};

type AnalyticsDocumentLike<TScript extends ScriptNodeLike = HTMLScriptElement> = {
  readonly title: string;
  readonly head: {
    querySelector(selector: string): unknown;
    appendChild(node: TScript): unknown;
  };
  createElement(tagName: 'script'): TScript;
};

type AnalyticsEnv<TScript extends ScriptNodeLike = HTMLScriptElement> = {
  readonly win: AnalyticsWindowLike;
  readonly doc: AnalyticsDocumentLike<TScript>;
};

type GoogleAnalyticsTracker = {
  trackPageView(location: AnalyticsLocationInput): void;
};

const NOOP_TRACKER: GoogleAnalyticsTracker = {
  trackPageView() {},
};

function ensureGtagFunction(win: AnalyticsWindowLike): (...args: unknown[]) => void {
  const dataLayer = win.dataLayer ?? [];
  win.dataLayer = dataLayer;
  if (!win.gtag) {
    // gtag.js yêu cầu đối tượng IArguments trong dataLayer thay vì mảng thường.
    win.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      dataLayer.push(arguments);
    };
  }
  return win.gtag;
}

/** Nạp gtag.js bất đồng bộ (tuân thủ CSP không inline script) và trả bộ ghi nhận page_view cho SPA. */
export function initGoogleAnalytics<TScript extends ScriptNodeLike = HTMLScriptElement>(
  measurementId: string | null,
  env?: AnalyticsEnv<TScript>,
): GoogleAnalyticsTracker {
  if (!measurementId || !GA_MEASUREMENT_ID_PATTERN.test(measurementId)) {
    return NOOP_TRACKER;
  }

  const runtime = env ?? ({ win: window as AnalyticsWindowLike, doc: document } as AnalyticsEnv<TScript>);
  const gtag = ensureGtagFunction(runtime.win);

  if (!runtime.doc.head.querySelector('script[data-angia-ga]')) {
    const script = runtime.doc.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.dataset.angiaGa = 'true';
    gtag('consent', 'default', CONSENT_DENIED);
    runtime.doc.head.appendChild(script);

    gtag('js', new Date());
    gtag('config', measurementId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
  }

  let lastLocation = '';
  return {
    trackPageView(location: AnalyticsLocationInput) {
      const { pagePath, pageLocation } = sanitizeAnalyticsLocation(location);
      if (pageLocation === lastLocation) return;
      lastLocation = pageLocation;
      gtag('event', 'page_view', {
        page_path: pagePath,
        page_location: pageLocation,
        page_title: runtime.doc.title,
      });
    },
  };
}
