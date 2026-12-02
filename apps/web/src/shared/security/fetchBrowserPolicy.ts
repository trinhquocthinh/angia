export async function fetchBrowserPolicy() {
  const response = await fetch('/api/browser-policy', {
    credentials: 'same-origin',
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error('Không tải được cấu hình trình duyệt.');
  // Cấu hình chỉ có một boolean; không kéo Zod/contracts vào bundle khởi động mọi trang.
  const body: unknown = await response.json();
  if (
    !body ||
    typeof body !== 'object' ||
    !('blockInspect' in body) ||
    typeof body.blockInspect !== 'boolean'
  ) {
    throw new Error('Cấu hình trình duyệt không hợp lệ.');
  }
  return { blockInspect: body.blockInspect };
}
