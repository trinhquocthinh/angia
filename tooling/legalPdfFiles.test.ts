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

describe('Tệp PDF văn bản pháp lý tĩnh v1.0 và v1.1', () => {
  it.each([
    {
      file: 'terms-v1-0.pdf',
      title: 'ĐIỀU KHOẢN SỬ DỤNG AN GIA',
      version: 'Phiên bản: 1.0',
      effectiveDate: '30-11-2026',
      lastSection: '17. Liên hệ',
    },
    {
      file: 'privacy-v1-0.pdf',
      title: 'CHÍNH SÁCH QUYỀN RIÊNG TƯ AN GIA',
      version: 'Phiên bản: 1.0',
      effectiveDate: '30-11-2026',
      lastSection: '15. Liên hệ',
    },
    {
      file: 'privacy-v1-1.pdf',
      title: 'CHÍNH SÁCH QUYỀN RIÊNG TƯ AN GIA',
      version: 'Phiên bản: 1.1',
      effectiveDate: '02-12-2026',
      lastSection: '15. Liên hệ',
    },
  ])(
    'TC-752: $file có header PDF hợp lệ, đủ nội dung phát hành và không còn dấu vết bản nháp',
    async ({ file, title, version, effectiveDate, lastSection }) => {
      const buffer = readFileSync(new URL(`../apps/web/public/legal-pdf/${file}`, import.meta.url));
      expect(buffer.subarray(0, 7).toString('ascii')).toBe('%PDF-1.');

      const text = await extractPdfText(buffer);
      expect(text).toContain(title);
      expect(text).toContain(version);
      expect(text).toContain(effectiveDate);
      expect(text).toContain('QoLgroup');
      expect(text).toContain(lastSection);
      expect(text).not.toContain('[CẦN ĐIỀN]');
      expect(text).not.toContain('BẢN NHÁP');
    },
  );
});
