type CspCheckResult = {
  readonly ok: boolean;
  readonly missing: readonly string[];
};

const REQUIRED_SOURCES: ReadonlyArray<readonly [directive: string, source: string]> = [
  ['script-src', 'https://www.googletagmanager.com'],
  ['connect-src', 'https://www.google-analytics.com'],
  ['connect-src', 'https://*.google-analytics.com'],
  ['connect-src', 'https://*.analytics.google.com'],
  ['img-src', 'https://www.google-analytics.com'],
];

function parseDirectives(header: string): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const rawPart of header.split(';')) {
    const tokens = rawPart.trim().split(/\s+/).filter(Boolean);
    const name = tokens[0]?.toLowerCase();
    if (!name) continue;
    map.set(name, new Set(tokens.slice(1).map((token) => token.toLowerCase())));
  }
  return map;
}

function allowsSource(tokens: ReadonlySet<string>, required: string): boolean {
  if (tokens.has('*') || tokens.has('https:') || tokens.has(required)) return true;
  if (required === 'https://www.google-analytics.com' && tokens.has('https://*.google-analytics.com')) {
    return true;
  }
  return false;
}

/** Kiểm tra header CSP có cho phép đủ các miền Google Analytics 4 hay chưa. */
export function checkGa4CspHeader(header: string | null): CspCheckResult {
  if (!header || !header.trim()) return { ok: true, missing: [] };
  const directives = parseDirectives(header);
  const fallback = directives.get('default-src') ?? new Set<string>();
  const missing: string[] = [];

  for (const [directive, source] of REQUIRED_SOURCES) {
    const effective = directives.get(directive) ?? fallback;
    if (!allowsSource(effective, source)) {
      missing.push(`${directive} thiếu ${source}`);
    }
  }
  return { ok: missing.length === 0, missing };
}
