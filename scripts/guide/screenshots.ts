import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import type { GuideViewport } from '../../apps/web/src/features/guide/domain/guideTypes.js';
import { attachGuideScreenshotFixtures } from './guideScreenshotFixtures.js';
import {
  GUIDE_VIEWPORTS,
  SCREENSHOT_TARGETS,
  screenshotFilename,
  type ScreenshotTarget,
} from './screenshotTargets.js';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUTPUT_DIR = join(ROOT_DIR, 'apps/web/public/images/guide');
const PREFERRED_PORT = 5179;

async function findAvailablePort(preferred: number): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once('error', () => {
      const fallback = createServer();
      fallback.once('error', reject);
      fallback.listen(0, '127.0.0.1', () => {
        const address = fallback.address();
        const port = typeof address === 'object' && address ? address.port : 0;
        fallback.close(() => resolvePort(port));
      });
    });
    server.listen(preferred, '127.0.0.1', () => {
      server.close(() => resolvePort(preferred));
    });
  });
}

async function waitForServer(url: string, timeoutMs = 20_000): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // Đợi vite preview khởi động xong.
    }
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error(`Không kết nối được vite preview tại ${url} sau ${timeoutMs}ms.`);
}

async function captureTarget(
  browser: Awaited<ReturnType<typeof chromium.launch>>,
  baseUrl: string,
  target: ScreenshotTarget,
  viewportName: GuideViewport,
): Promise<string> {
  const viewport = GUIDE_VIEWPORTS[viewportName];
  const context = await browser.newContext({
    viewport,
    hasTouch: viewportName === 'mobile',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    reducedMotion: 'reduce',
    deviceScaleFactor: 2,
  });
  // Ảnh hướng dẫn dùng giao diện thường quanh năm, không chụp trang trí mùa Noel.
  await context.addInitScript(() => sessionStorage.setItem('angen.season', 'off'));
  try {
    const page = await context.newPage();
    await attachGuideScreenshotFixtures(page, target.role);
    await page.goto(`${baseUrl}${target.path}`, { waitUntil: 'networkidle' });
    if (target.dismissUploadReminder) {
      const understood = page.getByRole('button', { name: 'Tôi đã hiểu', exact: true });
      if (await understood.isVisible({ timeout: 2_500 }).catch(() => false)) {
        await understood.click();
        await understood.waitFor({ state: 'hidden', timeout: 3_000 }).catch(() => undefined);
      }
    }
    if (target.clickButtonName) {
      const targetBtn = page
        .locator('main')
        .getByText(target.clickButtonName, { exact: true })
        .filter({ visible: true })
        .first();
      if (await targetBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
        await targetBtn.click();
      }
    }
    await page
      .locator('main')
      .getByText(target.waitForText, { exact: false })
      .filter({ visible: true })
      .first()
      .waitFor({ timeout: 10_000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await page.waitForTimeout(200);
    const filename = screenshotFilename(target.slug, viewportName);
    const outPath = join(OUTPUT_DIR, filename);
    await page.screenshot({ path: outPath, fullPage: false });
    return outPath;
  } finally {
    await context.close();
  }
}

async function main() {
  const skipBuild = process.argv.includes('--skip-build');
  if (!skipBuild) {
    console.log('Đang build @angia/web trước khi chụp ảnh hướng dẫn...');
    execFileSync('yarn', ['workspace', '@angia/web', 'exec', 'vite', 'build'], {
      cwd: ROOT_DIR,
      stdio: 'inherit',
    });
  }
  mkdirSync(OUTPUT_DIR, { recursive: true });
  const port = await findAvailablePort(PREFERRED_PORT);
  const baseUrl = `http://127.0.0.1:${port}`;
  const preview: ChildProcess = spawn(
    join(ROOT_DIR, 'node_modules/.bin/vite'),
    ['preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: join(ROOT_DIR, 'apps/web'), stdio: 'ignore' },
  );
  let browser: Awaited<ReturnType<typeof chromium.launch>> | null = null;
  try {
    await waitForServer(baseUrl);
    browser = await chromium.launch();
    const generated: string[] = [];
    for (const target of SCREENSHOT_TARGETS) {
      for (const viewport of ['desktop', 'mobile'] as const) {
        const file = await captureTarget(browser, baseUrl, target, viewport);
        generated.push(file);
        console.log(`Đã chụp: ${file}`);
      }
    }
    console.log(`Hoàn tất ${generated.length} ảnh hướng dẫn trong ${OUTPUT_DIR}.`);
  } finally {
    await browser?.close();
    preview.kill('SIGTERM');
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
