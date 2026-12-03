import { checkGa4CspHeader } from './checkGa4Csp.js';

const GA_ID_PATTERN = /^G-[A-Z0-9]{4,20}$/;

type CliArgs = {
  readonly baseUrl: string;
  readonly expectedId: string | null;
};

type CheckOutcome = {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
};

function parseArgs(argv: readonly string[]): CliArgs {
  let baseUrl = 'https://angia.toniboy.io.vn';
  let expectedId: string | null = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--url' && argv[i + 1]) {
      baseUrl = argv[++i]!;
    } else if (arg === '--expected' && argv[i + 1]) {
      expectedId = argv[++i]!;
    } else if (arg.startsWith('http://') || arg.startsWith('https://')) {
      baseUrl = arg;
    } else if (GA_ID_PATTERN.test(arg)) {
      expectedId = arg;
    }
  }
  return { baseUrl: baseUrl.replace(/\/+$/, ''), expectedId };
}

async function checkBrowserPolicy(baseUrl: string, expectedId: string | null): Promise<CheckOutcome> {
  const res = await fetch(`${baseUrl}/api/browser-policy`, { cache: 'no-store' });
  if (!res.ok) {
    return { name: 'GET /api/browser-policy', ok: false, detail: `HTTP ${res.status}` };
  }
  const cacheControl = res.headers.get('cache-control') ?? '';
  const body = (await res.json()) as { blockInspect?: unknown; gaMeasurementId?: unknown };
  const gaId = typeof body.gaMeasurementId === 'string' ? body.gaMeasurementId : null;
  if (!gaId || !GA_ID_PATTERN.test(gaId)) {
    return {
      name: 'GET /api/browser-policy',
      ok: false,
      detail: `gaMeasurementId=${String(body.gaMeasurementId)} (chưa bật GA_MEASUREMENT_ID hoặc chưa deploy API mới)`,
    };
  }
  if (expectedId && gaId !== expectedId) {
    return {
      name: 'GET /api/browser-policy',
      ok: false,
      detail: `nhận ${gaId}, kỳ vọng ${expectedId}`,
    };
  }
  const cacheNote = cacheControl.includes('no-store')
    ? 'no-store'
    : `Cache-Control=${cacheControl || 'trống'}`;
  return { name: 'GET /api/browser-policy', ok: true, detail: `gaMeasurementId=${gaId} (${cacheNote})` };
}

async function checkPageCsp(baseUrl: string, path: string): Promise<CheckOutcome> {
  const res = await fetch(`${baseUrl}${path}`, { redirect: 'follow' });
  if (!res.ok) return { name: `CSP ${path}`, ok: false, detail: `HTTP ${res.status}` };
  const csp = res.headers.get('content-security-policy');
  const check = checkGa4CspHeader(csp);
  if (!check.ok) {
    return { name: `CSP ${path}`, ok: false, detail: check.missing.join('; ') };
  }
  return { name: `CSP ${path}`, ok: true, detail: csp ? 'đã mở đủ nguồn GA4' : 'không đặt header CSP' };
}

async function checkIntroScript(baseUrl: string): Promise<CheckOutcome> {
  const res = await fetch(`${baseUrl}/gioi-thieu.js`, { cache: 'no-store' });
  if (!res.ok) return { name: 'GET /gioi-thieu.js', ok: false, detail: `HTTP ${res.status}` };
  const source = await res.text();
  const hasLoader =
    source.includes('/api/browser-policy') && source.includes('https://www.googletagmanager.com/gtag/js?id=');
  return {
    name: 'GET /gioi-thieu.js',
    ok: hasLoader,
    detail: hasLoader ? 'đã có bộ nạp GA4 động' : 'chưa thấy bộ nạp GA4 (cần deploy web mới)',
  };
}

async function main(): Promise<void> {
  const { baseUrl, expectedId } = parseArgs(process.argv.slice(2));
  console.log(`Kiểm tra GA4 tại ${baseUrl}${expectedId ? ` (kỳ vọng ${expectedId})` : ''}...\n`);

  const outcomes = await Promise.all([
    checkBrowserPolicy(baseUrl, expectedId),
    checkPageCsp(baseUrl, '/gioi-thieu'),
    checkPageCsp(baseUrl, '/'),
    checkIntroScript(baseUrl),
  ]);

  let failed = 0;
  for (const item of outcomes) {
    const icon = item.ok ? 'PASS' : 'FAIL';
    console.log(`[${icon}] ${item.name}: ${item.detail}`);
    if (!item.ok) failed++;
  }

  console.log('');
  if (failed > 0) {
    console.error(`Phát hiện ${failed} mục chưa đạt. Hãy kiểm tra lại bước cấu hình rồi chạy lại.`);
    process.exit(1);
  }
  console.log(
    'HOÀN TẤT. Tiếp theo mở trình duyệt vào /gioi-thieu (tắt AdBlock) rồi xem Google Analytics → Reports → Realtime (10-30 giây).',
  );
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Lỗi khi kiểm tra GA4: ${message}`);
  process.exit(1);
});
