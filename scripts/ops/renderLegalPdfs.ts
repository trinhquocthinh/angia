import { access, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const WEB_DIR = resolve(ROOT_DIR, 'apps/web');
const DIST_INDEX = resolve(WEB_DIR, 'dist/index.html');
const OUTPUT_DIR = resolve(WEB_DIR, 'public/legal-pdf');

type LegalPdfJob = {
  file: string;
  outputName: string;
  footerLabel: string;
};

const JOBS: readonly LegalPdfJob[] = [
  {
    file: 'terms-v1-0.md',
    outputName: 'terms-v1-0.pdf',
    footerLabel: 'AN GIA — Điều khoản sử dụng (Phiên bản 1.0)',
  },
  {
    file: 'privacy-v1-0.md',
    outputName: 'privacy-v1-0.pdf',
    footerLabel: 'AN GIA — Chính sách quyền riêng tư (Phiên bản 1.0)',
  },
  {
    file: 'privacy-v1-1.md',
    outputName: 'privacy-v1-1.pdf',
    footerLabel: 'AN GIA — Chính sách quyền riêng tư (Phiên bản 1.1)',
  },
];

function buildFooterTemplate(label: string): string {
  return [
    '<div style="width:100%;font-family:sans-serif;font-size:8.5px;color:#55615f;padding:0 16mm;',
    'display:flex;justify-content:space-between;align-items:center;">',
    `<span>${label}</span>`,
    '<span>Trang <span class="pageNumber"></span> / <span class="totalPages"></span></span>',
    '</div>',
  ].join('');
}

async function renderOnePdf(
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  baseUrl: string,
  job: LegalPdfJob,
): Promise<string> {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    colorScheme: 'light',
  });
  try {
    const page = await context.newPage();
    await page.route('**/api/**', (route) =>
      route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }),
    );
    await page.addInitScript(() => {
      localStorage.setItem('angia-theme', 'light');
      localStorage.setItem('angia-large-text', 'false');
    });
    await page.goto(`${baseUrl}/legal-view?file=${job.file}`, { waitUntil: 'domcontentloaded' });
    await page.locator('h1.legal-reader-title').waitFor({ state: 'visible', timeout: 15_000 });
    await page
      .locator('article.legal-reader-article h2')
      .first()
      .waitFor({ state: 'visible', timeout: 15_000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      const images = Array.from(document.images);
      await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
    });

    const outputPath = resolve(OUTPUT_DIR, job.outputName);
    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      margin: { top: '18mm', right: '16mm', bottom: '18mm', left: '16mm' },
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: buildFooterTemplate(job.footerLabel),
    });
    return outputPath;
  } finally {
    await context.close();
  }
}

async function main(): Promise<void> {
  try {
    await access(DIST_INDEX);
  } catch {
    throw new Error(
      'Chưa có bản build web tại apps/web/dist. Hãy chạy yarn workspace @angia/web build trước.',
    );
  }

  await mkdir(OUTPUT_DIR, { recursive: true });
  const server = await preview({
    configFile: resolve(WEB_DIR, 'vite.config.ts'),
    root: WEB_DIR,
    preview: { host: '127.0.0.1', port: 0 },
  });

  let browser: Awaited<ReturnType<typeof chromium.launch>> | null = null;
  try {
    const address = server.httpServer.address();
    if (!address || typeof address === 'string') {
      throw new Error('Không xác định được cổng máy chủ xem trước Vite.');
    }
    const baseUrl = `http://127.0.0.1:${address.port}`;
    browser = await chromium.launch();
    for (const job of JOBS) {
      const output = await renderOnePdf(browser, baseUrl, job);
      console.log(`Đã xuất PDF: ${output}`);
    }
  } finally {
    if (browser) await browser.close();
    await server.close();
  }
}

try {
  await main();
} catch (error) {
  console.error('Xuất PDF văn bản pháp lý thất bại:', error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
