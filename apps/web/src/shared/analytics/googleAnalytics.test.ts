import { describe, expect, it } from 'vitest';
import { initGoogleAnalytics } from './googleAnalytics';

type FakeScript = {
  async: boolean;
  src: string;
  dataset: Record<string, string | undefined>;
};

function createFakeEnv(title = 'AN GEN') {
  const scripts: FakeScript[] = [];
  const win: { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void } = {};
  const env = {
    win,
    doc: {
      title,
      head: {
        querySelector: (selector: string) =>
          selector === 'script[data-angia-ga]'
            ? (scripts.find((item) => item.dataset.angiaGa === 'true') ?? null)
            : null,
        appendChild: (node: FakeScript) => {
          scripts.push(node);
          return node;
        },
      },
      createElement: (): FakeScript => ({ async: false, src: '', dataset: {} }),
    },
  };
  return { env, scripts };
}

describe('Nạp và gửi page_view sang Google Analytics 4', () => {
  it('không chèn script và không tạo dataLayer khi mã đo lường rỗng hoặc sai định dạng', () => {
    const { env, scripts } = createFakeEnv();
    for (const invalid of [null, '', 'UA-12345', 'G-bad']) {
      const tracker = initGoogleAnalytics(invalid, env);
      tracker.trackPageView({
        origin: 'https://angen.famizi.vn',
        pathname: '/login',
        search: '',
      });
    }

    expect(scripts).toHaveLength(0);
    expect(env.win.dataLayer).toBeUndefined();
  });

  it('chèn script gtag.js đúng một lần, tắt quảng cáo/signals và gửi page_view đã làm sạch', () => {
    const { env, scripts } = createFakeEnv('AN GEN');
    const first = initGoogleAnalytics('G-ABCD1234EF', env);
    initGoogleAnalytics('G-ABCD1234EF', env);

    expect(scripts).toHaveLength(1);
    expect(scripts[0]?.async).toBe(true);
    expect(scripts[0]?.src).toBe('https://www.googletagmanager.com/gtag/js?id=G-ABCD1234EF');

    first.trackPageView({
      origin: 'https://angen.famizi.vn',
      pathname: '/profiles/550e8400-e29b-41d4-a716-446655440000/medications',
      search: '?token=secret',
    });
    // Lặp lại cùng đường dẫn không gửi đúp page_view.
    first.trackPageView({
      origin: 'https://angen.famizi.vn',
      pathname: '/profiles/550e8400-e29b-41d4-a716-446655440000/medications',
      search: '',
    });
    first.trackPageView({
      origin: 'https://angen.famizi.vn',
      pathname: '/upload',
      search: '',
    });

    const dataLayer = (env.win.dataLayer ?? []) as IArguments[];
    // Mỗi phần tử trong dataLayer phải là IArguments (không phải Array thường) theo yêu cầu gtag.js.
    expect(dataLayer.every((entry) => !Array.isArray(entry) && typeof entry.length === 'number')).toBe(true);

    const commands = dataLayer.map((entry) => Array.from(entry)).slice(1);
    // Từ chối lưu trữ trước mọi lệnh khác: gtag.js không đặt cookie _ga, chỉ gửi ping không cookie.
    expect(Array.from(dataLayer[0] ?? [])).toEqual([
      'consent',
      'default',
      {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      },
    ]);
    expect(commands[0]?.[0]).toBe('js');
    expect(commands[0]?.[1]).toBeInstanceOf(Date);
    expect(commands[1]).toEqual([
      'config',
      'G-ABCD1234EF',
      {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      },
    ]);
    expect(commands.slice(2)).toEqual([
      [
        'event',
        'page_view',
        {
          page_path: '/profiles/:id/medications',
          page_location: 'https://angen.famizi.vn/profiles/:id/medications',
          page_title: 'AN GEN',
        },
      ],
      [
        'event',
        'page_view',
        {
          page_path: '/upload',
          page_location: 'https://angen.famizi.vn/upload',
          page_title: 'AN GEN',
        },
      ],
    ]);
  });
});
