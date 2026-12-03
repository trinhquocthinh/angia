const GA_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]{4,20}$/;

type BrowserPolicy = {
  readonly blockInspect: boolean;
  readonly gaMeasurementId: string | null;
};

export async function fetchBrowserPolicy(): Promise<BrowserPolicy> {
  const response = await fetch('/api/browser-policy', {
    credentials: 'same-origin',
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error('Không tải được cấu hình trình duyệt.');
  // Cấu hình gọn nhẹ; không kéo Zod/contracts vào bundle khởi động mọi trang.
  const body: unknown = await response.json();
  if (
    !body ||
    typeof body !== 'object' ||
    !('blockInspect' in body) ||
    typeof body.blockInspect !== 'boolean'
  ) {
    throw new Error('Cấu hình trình duyệt không hợp lệ.');
  }
  const rawGaId = 'gaMeasurementId' in body ? body.gaMeasurementId : null;
  if (rawGaId !== null && (typeof rawGaId !== 'string' || !GA_MEASUREMENT_ID_PATTERN.test(rawGaId))) {
    throw new Error('Cấu hình trình duyệt không hợp lệ.');
  }
  return { blockInspect: body.blockInspect, gaMeasurementId: rawGaId };
}
