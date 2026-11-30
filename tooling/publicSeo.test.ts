import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const readWebFile = (path: string) => readFileSync(new URL('../apps/web/' + path, import.meta.url), 'utf8');
const canonical = 'https://angia.toniboy.io.vn/gioi-thieu';

it('Chỉ đưa trang giới thiệu công khai vào sitemap và cho phép đọc nội dung ngay trong HTML', () => {
  const html = readWebFile('gioi-thieu.html');
  expect(html).toContain('<h1>Sổ sức khỏe cho cả gia đình</h1>');
  expect(html).toContain(`rel="canonical" href="${canonical}"`);
  expect(html).toContain(`property="og:url" content="${canonical}"`);
  expect(html).not.toContain('noindex');
  expect(readWebFile('public/sitemap.xml').match(/<loc>[^<]+<\/loc>/g)).toEqual([`<loc>${canonical}</loc>`]);
  expect(readWebFile('public/robots.txt')).toContain('Sitemap: https://angia.toniboy.io.vn/sitemap.xml');
  expect(readWebFile('index.html')).toContain('<meta name="robots" content="noindex" />');
});
