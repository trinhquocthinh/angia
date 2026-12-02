import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { forbiddenWords } from '@angia/contracts';

const canonical = 'https://angia.toniboy.io.vn/gioi-thieu';
const ogImage = 'https://angia.toniboy.io.vn/og-gioi-thieu.png';
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const EXTRA_FORBIDDEN =
  'xấu|bất thường|bình thường|ổn định|chẩn đoán|khuyến nghị|tư vấn y khoa|tư vấn điều trị|cần chú ý|báo động|sốt cao|ngừa bệnh'.split(
    '|',
  );
const ALL_FORBIDDEN = [...new Set([...forbiddenWords, ...EXTRA_FORBIDDEN])];

const readWebText = (relPath: string) =>
  readFileSync(new URL('../apps/web/' + relPath, import.meta.url), 'utf8');
const readWebBytes = (relPath: string) => readFileSync(new URL('../apps/web/' + relPath, import.meta.url));
const webPublicExists = (urlPath: string) =>
  existsSync(new URL(`../apps/web/public${urlPath}`, import.meta.url));

const stripHtmlText = (html: string) =>
  html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

const findForbidden = (text: string) => {
  const normalized = text.normalize('NFC').toLowerCase();
  return ALL_FORBIDDEN.filter((word) => normalized.includes(word.normalize('NFC').toLowerCase()));
};

const extractAttr = (tag: string, name: string) =>
  tag.match(new RegExp(`\\b${name}=["']([^"']+)["']`, 'i'))?.[1] ?? '';

describe('SEO, GEO, CSP và tuân thủ y đức trang /gioi-thieu', () => {
  it('có đủ thẻ meta SEO, geo-targeting Việt Nam, Open Graph 1200x630 và Twitter Card', () => {
    const html = readWebText('gioi-thieu.html');
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1]?.trim() ?? '';
    const descMatch = html.match(/<meta\b[^>]*name=["']description["'][^>]*>/i)?.[0] ?? '';
    const desc = extractAttr(descMatch, 'content');

    expect(html).toContain('<html lang="vi">');
    expect(html).toMatch(/<meta\s+charset=["']UTF-8["']\s*\/?>/i);
    expect(html).toMatch(/<meta\s+name=["']viewport["']/i);
    expect(title).toContain('AN GIA');
    expect(title.length).toBeGreaterThanOrEqual(45);
    expect(title.length).toBeLessThanOrEqual(68);
    expect(desc.length).toBeGreaterThanOrEqual(120);
    expect(desc.length).toBeLessThanOrEqual(165);
    expect(html).not.toContain('noindex');
    const robotsMatch = html.match(/<meta\b[^>]*name=["']robots["'][^>]*>/i)?.[0] ?? '';
    expect(extractAttr(robotsMatch, 'content')).toBe(
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    );
    expect(html).toContain(`<link rel="canonical" href="${canonical}" />`);
    expect(html).toContain(`<link rel="alternate" hreflang="vi-VN" href="${canonical}" />`);
    expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="${canonical}" />`);

    for (const snippet of [
      'property="og:type" content="website"',
      'property="og:locale" content="vi_VN"',
      'property="og:site_name" content="AN GIA"',
      `property="og:url" content="${canonical}"`,
      `property="og:image" content="${ogImage}"`,
      'property="og:image:type" content="image/png"',
      'property="og:image:width" content="1200"',
      'property="og:image:height" content="630"',
      'property="og:image:alt"',
      'name="twitter:card" content="summary_large_image"',
      `name="twitter:image" content="${ogImage}"`,
    ]) {
      expect(html).toContain(snippet);
    }

    const ogBytes = readWebBytes('public/og-gioi-thieu.png');
    expect(ogBytes.byteLength).toBeGreaterThan(15_000);
    expect(ogBytes.byteLength).toBeLessThan(300_000);
    expect(ogBytes.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
    expect(ogBytes.subarray(12, 16).toString('ascii')).toBe('IHDR');
    expect(ogBytes.readUInt32BE(16)).toBe(1200);
    expect(ogBytes.readUInt32BE(20)).toBe(630);
  });

  it('tuân thủ CSP Production (không inline script thực thi, mọi asset nội bộ tồn tại thật)', () => {
    const html = readWebText('gioi-thieu.html');
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    expect(scripts.length).toBeGreaterThanOrEqual(2);
    for (const [, attrs = '', body = ''] of scripts) {
      const type = extractAttr(attrs, 'type');
      const src = extractAttr(attrs, 'src');
      if (type === 'application/ld+json') continue;
      expect(src).toMatch(/^\/[a-z0-9._/-]+$/i);
      expect(body.trim()).toBe('');
      expect(webPublicExists(src)).toBe(true);
    }

    const srcs = [...html.matchAll(/\bsrc=["']([^"']+)["']/gi)].map((m) => m[1]!);
    for (const src of srcs) {
      expect(src).toMatch(/^\/[^/]/);
      expect(webPublicExists(src)).toBe(true);
    }

    const styles = [...html.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi)];
    expect(styles.length).toBeGreaterThanOrEqual(1);
    for (const match of styles) {
      const href = extractAttr(match[0], 'href');
      expect(href).toMatch(/^\/[^/]/);
      if (href !== '/gioi-thieu.css') expect(webPublicExists(href)).toBe(true);
    }
  });

  it('có JSON-LD @graph đầy đủ, khớp 100% FAQ hiển thị và cấu trúc HTML ngữ nghĩa GEO', () => {
    const html = readWebText('gioi-thieu.html');
    const visibleText = stripHtmlText(html);
    const ldMatch = html.match(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
    expect(ldMatch).toBeTruthy();

    const ld = JSON.parse(ldMatch![1]!) as {
      '@context': string;
      '@graph': Array<Record<string, unknown>>;
    };
    expect(ld['@context']).toBe('https://schema.org');
    const byType = new Map(ld['@graph'].map((node) => [node['@type'], node]));
    for (const schemaType of ['Organization', 'WebSite', 'WebApplication', 'AboutPage', 'FAQPage']) {
      expect(byType.has(schemaType)).toBe(true);
    }

    const app = byType.get('WebApplication')!;
    expect(app['inLanguage']).toBe('vi-VN');
    expect((app['areaServed'] as Record<string, unknown>)['identifier']).toBe('VN');
    expect((app['offers'] as Record<string, unknown>)['price']).toBe('0');
    expect((app['offers'] as Record<string, unknown>)['priceCurrency']).toBe('VND');
    expect(byType.get('AboutPage')!['url']).toBe(canonical);

    const faq = byType.get('FAQPage')!['mainEntity'] as Array<{
      name: string;
      acceptedAnswer: { text: string };
    }>;
    expect(faq.length).toBeGreaterThanOrEqual(5);
    const privacy = faq.find(
      (item) => item.name === 'Làm sao để che thông tin cá nhân trước khi gửi ảnh cho AI?',
    );
    expect(privacy?.acceptedAnswer.text).toContain('kiểm tra lại ảnh');
    for (const item of faq) {
      expect(visibleText).toContain(item.name);
      expect(visibleText).toContain(item.acceptedAnswer.text);
    }

    expect(html.match(/<h1\b[^>]*>/g)?.length).toBe(1);
    expect(html).toMatch(/<h1\b[^>]*>Mẹ uống thuốc chưa\? Mở sổ là biết\.<\/h1>/);
    for (const marker of [
      '<header',
      '<nav',
      '<main',
      '<footer',
      '<table',
      '<ol',
      '<details',
      'href="/register"',
      'href="/login"',
      'href="/legal-pdf/terms-v1-0.pdf"',
      'href="/legal-pdf/privacy-v1-1.pdf"',
      'href="/llms.txt"',
    ]) {
      expect(html).toContain(marker);
    }
  });

  it('cấu hình đúng robots.txt, sitemap.xml, llms.txt, nginx.conf và giữ SPA index.html noindex', () => {
    expect(readWebText('public/sitemap.xml').match(/<loc>[^<]+<\/loc>/g)).toEqual([
      `<loc>${canonical}</loc>`,
    ]);
    expect(readWebText('public/sitemap.xml')).toContain('<lastmod>2026-12-01</lastmod>');

    const robots = readWebText('public/robots.txt');
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Allow: /');
    expect(robots).toContain('Disallow: /api/');
    expect(robots).toContain('Sitemap: https://angia.toniboy.io.vn/sitemap.xml');

    const llms = readWebText('public/llms.txt');
    expect(llms.startsWith('# AN GIA')).toBe(true);
    for (const token of [
      'Chủ hộ',
      'Đồng quản lý',
      'Thành viên',
      '12 mục',
      '91/2025/QH15',
      '356/2025/NĐ-CP',
      'BR-033',
      '0 VND',
      '/gioi-thieu',
      '/register',
      '/login',
      '/legal/terms-v1-0.md',
      '/legal/privacy-v1-1.md',
    ]) {
      expect(llms).toContain(token);
    }

    expect(readWebText('index.html')).toContain('<meta name="robots" content="noindex" />');

    const nginx = readWebText('nginx.conf');
    for (const loc of ['/gioi-thieu', '/robots.txt', '/sitemap.xml', '/llms.txt']) {
      const block =
        nginx.match(
          new RegExp(`location\\s+=\\s+${loc.replace('.', '\\.')}\\s*\\{([\\s\\S]*?)^ {4}\\}`, 'm'),
        )?.[1] ?? '';
      expect(block).toContain('=404');
      expect(block).toContain('add_header Cache-Control "no-cache";');
      expect(block).toContain('add_header X-Content-Type-Options "nosniff" always;');
      expect(block).toContain('add_header Referrer-Policy "same-origin" always;');
      expect(block).toContain('add_header X-Frame-Options "DENY" always;');
    }
    expect(nginx).toContain('location = /gioi-thieu.html');
    expect(nginx).toContain('location = /gioi-thieu/');
  });

  it('BR-033 / BR-063: toàn bộ nội dung /gioi-thieu và llms.txt không chứa từ cấm đánh giá lâm sàng', () => {
    const html = readWebText('gioi-thieu.html');
    const llms = readWebText('public/llms.txt');
    const jsonLd =
      html.match(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i)?.[1] ?? '';
    const metaTexts = [...html.matchAll(/<(?:title|meta)\b[^>]*>/gi)].join(' ');

    expect(findForbidden(stripHtmlText(html))).toEqual([]);
    expect(findForbidden(metaTexts)).toEqual([]);
    expect(findForbidden(jsonLd)).toEqual([]);
    expect(findForbidden(llms)).toEqual([]);
  });
});
