import sharp from 'sharp';

export async function renderFakeDocumentImage(lines: readonly string[]): Promise<Buffer> {
  const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const text = ['DỮ LIỆU GIẢ — KIỂM THỬ GIAO DIỆN', ...lines]
    .map((line, index) => `<text x="40" y="${65 + index * 70}" font-size="24">${escape(line)}</text>`)
    .join('');
  return sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="700">
    <rect width="1000" height="700" fill="white"/><g fill="#222" font-family="sans-serif">${text}</g>
    </svg>`),
  )
    .jpeg({ quality: 85 })
    .toBuffer();
}
