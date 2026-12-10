import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { usePublicRegistrationOpen } from './usePublicRegistrationOpen';

function readValue(enabled: boolean, cached?: boolean) {
  const client = new QueryClient();
  if (cached !== undefined) client.setQueryData(['account', 'registration-switch'], cached);
  const fetchOpen = vi.fn(async () => false);
  let value: boolean | undefined;
  function Probe() {
    value = usePublicRegistrationOpen(fetchOpen, enabled);
    return null;
  }
  renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <Probe />
    </QueryClientProvider>,
  );
  client.clear();
  return { value, fetchOpen };
}

describe('Hook đọc trạng thái mở đăng ký công khai', () => {
  it('TC-832: mặc định true khi chưa có dữ liệu và trả đúng giá trị cache khi đã tải', () => {
    expect(readValue(false).value).toBe(true);
    expect(readValue(true).value).toBe(true);
    expect(readValue(true, false).value).toBe(false);
    expect(readValue(true, true).value).toBe(true);
  });
});
