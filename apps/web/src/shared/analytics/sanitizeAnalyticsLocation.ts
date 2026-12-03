const UUID_SEGMENT_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_UTM_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
]);

export type AnalyticsLocationInput = {
  readonly origin: string;
  readonly pathname: string;
  readonly search: string;
};

type SanitizedAnalyticsLocation = {
  readonly pagePath: string;
  readonly pageLocation: string;
};

/** Ẩn UUID và chỉ giữ tham số utm_* để tránh rò rỉ mã hồ sơ, token lời mời hay đặt lại mật khẩu sang GA4. */
export function sanitizeAnalyticsLocation(location: AnalyticsLocationInput): SanitizedAnalyticsLocation {
  const cleanPathname = location.pathname
    .split('/')
    .map((segment) => (UUID_SEGMENT_PATTERN.test(segment) ? ':id' : segment))
    .join('/');

  const filtered = new URLSearchParams();
  if (location.search) {
    const incoming = new URLSearchParams(location.search);
    for (const [key, value] of incoming.entries()) {
      if (ALLOWED_UTM_PARAMS.has(key) && value) {
        filtered.append(key, value);
      }
    }
  }

  const query = filtered.toString();
  const pagePath = query ? `${cleanPathname}?${query}` : cleanPathname;
  return { pagePath, pageLocation: `${location.origin}${pagePath}` };
}
