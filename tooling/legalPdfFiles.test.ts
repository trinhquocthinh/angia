import { readFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';

async function extractPdfText(buffer: Uint8Array): Promise<string> {
  const task = getDocument({ data: new Uint8Array(buffer), useSystemFonts: true });
  const document = await task.promise;
  try {
    const chunks: string[] = [];
    for (let index = 1; index <= document.numPages; index++) {
      const page = await document.getPage(index);
      const content = await page.getTextContent();
      const items = content.items.filter((item) => 'str' in item);
      chunks.push(items.map((item) => item.str).join(''));
    }
    return chunks.join('\n');
  } finally {
    await task.destroy();
  }
}

describe('Tệp PDF văn bản pháp lý tĩnh', () => {
  it.each([
    {
      file: 'terms-v1-0.pdf',
      title: 'ĐIỀU KHOẢN SỬ DỤNG AN GIA',
      version: '1.0',
      effective: '30-11-2026',
      contact: 'koolmaster1408@gmail.com',
      lastSection: '17. Liên hệ',
    },
    {
      file: 'privacy-v1-0.pdf',
      title: 'CHÍNH SÁCH QUYỀN RIÊNG TƯ AN GIA',
      version: '1.0',
      effective: '30-11-2026',
      contact: 'koolmaster1408@gmail.com',
      lastSection: '15. Liên hệ',
    },
    {
      file: 'terms-v1-1.pdf',
      title: 'ĐIỀU KHOẢN SỬ DỤNG AN GEN',
      version: '1.1',
      effective: '04-12-2026',
      contact: 'hotro@angen.famizi.vn',
      lastSection: '17. Liên hệ',
    },
    {
      file: 'privacy-v1-1.pdf',
      title: 'CHÍNH SÁCH QUYỀN RIÊNG TƯ AN GEN',
      version: '1.1',
      effective: '04-12-2026',
      contact: 'hotro@angen.famizi.vn',
      lastSection: '15. Liên hệ',
    },
  ])(
    'TC-752: $file có header PDF hợp lệ, đủ nội dung bản $version và không còn dấu vết bản nháp',
    async ({ file, title, version, effective, contact, lastSection }) => {
      const buffer = readFileSync(new URL(`../apps/web/public/legal-pdf/${file}`, import.meta.url));
      expect(buffer.subarray(0, 7).toString('ascii')).toBe('%PDF-1.');

      const text = await extractPdfText(buffer);
      expect(text).toContain(title);
      expect(text).toContain(`Phiên bản: ${version}`);
      expect(text).toContain(effective);
      expect(text).toContain(contact);
      expect(text).toContain('QoLgroup');
      expect(text).toContain(lastSection);
      expect(text).not.toContain('[CẦN ĐIỀN]');
      expect(text).not.toContain('BẢN NHÁP');
    },
  );
});
