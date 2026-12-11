import { expect, type Locator, type Page } from '@playwright/test';

export interface ResponsiveNavCheckOptions {
  viewportWidth: number;
  expectedLinkCount: number;
  minFontPx: number;
  checkFooter?: boolean;
}

interface NavMeasurement {
  horizontalOverflow: { text: string; scrollWidth: number; clientWidth: number }[];
  labelOverflows: {
    text: string;
    linkLeft: number;
    linkRight: number;
    spanLeft: number;
    spanRight: number;
  }[];
  smallFonts: { text: string; fontSize: number }[];
  overlaps: { first: string; second: string; aEdge: number; bEdge: number }[];
  rects: {
    text: string;
    left: number;
    right: number;
    top: number;
    bottom: number;
    width: number;
    height: number;
  }[];
}

function measureNavInPage(
  navEl: Element,
  { isRail, minFont }: { isRail: boolean; minFont: number },
): NavMeasurement {
  const links = Array.from(navEl.querySelectorAll<HTMLAnchorElement>('a'));
  const horizontalOverflow: NavMeasurement['horizontalOverflow'] = [];
  const labelOverflows: NavMeasurement['labelOverflows'] = [];
  const smallFonts: NavMeasurement['smallFonts'] = [];
  const rects = links.map((link) => {
    const rect = link.getBoundingClientRect();
    const text = (link.textContent ?? link.getAttribute('aria-label') ?? '').trim();
    if (link.scrollWidth > link.clientWidth + 1) {
      horizontalOverflow.push({ text, scrollWidth: link.scrollWidth, clientWidth: link.clientWidth });
    }
    const labelSpans = Array.from(link.querySelectorAll<HTMLElement>(':scope > span')).filter(
      (span) =>
        !span.classList.contains('role-navigation-icon-wrap') &&
        !span.classList.contains('role-navigation-badge') &&
        !span.classList.contains('role-navigation-add-circle') &&
        !span.classList.contains('sr-only') &&
        span.getAttribute('aria-hidden') !== 'true',
    );
    for (const span of labelSpans) {
      const spanRect = span.getBoundingClientRect();
      if (spanRect.left < rect.left - 1 || spanRect.right > rect.right + 1) {
        labelOverflows.push({
          text: span.textContent?.trim() ?? '',
          linkLeft: rect.left,
          linkRight: rect.right,
          spanLeft: spanRect.left,
          spanRight: spanRect.right,
        });
      }
      const fontSize = parseFloat(getComputedStyle(span).fontSize);
      if (fontSize < minFont) smallFonts.push({ text: span.textContent?.trim() ?? '', fontSize });
    }
    return {
      text,
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
    };
  });
  const overlaps: NavMeasurement['overlaps'] = [];
  for (let i = 0; i < rects.length - 1; i += 1) {
    const current = rects[i]!;
    const next = rects[i + 1]!;
    if (isRail && current.bottom > next.top + 1) {
      overlaps.push({ first: current.text, second: next.text, aEdge: current.bottom, bEdge: next.top });
    } else if (!isRail && current.right > next.left + 1) {
      overlaps.push({ first: current.text, second: next.text, aEdge: current.right, bEdge: next.left });
    }
  }
  return { horizontalOverflow, labelOverflows, smallFonts, overlaps, rects };
}

export async function assertResponsiveNavLayout(
  page: Page,
  nav: Locator,
  { viewportWidth, expectedLinkCount, minFontPx, checkFooter = true }: ResponsiveNavCheckOptions,
) {
  await expect(nav.getByRole('link')).toHaveCount(expectedLinkCount);
  if (viewportWidth === 768) expect((await nav.boundingBox())!.width).toBe(88);
  const metrics = await nav.evaluate(measureNavInPage, { isRail: viewportWidth >= 768, minFont: minFontPx });

  for (const rect of metrics.rects) {
    expect(rect.width, `Vùng chạm rộng ${rect.text}`).toBeGreaterThanOrEqual(48);
    expect(rect.height, `Vùng chạm cao ${rect.text}`).toBeGreaterThanOrEqual(48);
    expect(rect.left, `Mép trái ${rect.text}`).toBeGreaterThanOrEqual(-0.5);
    expect(rect.right, `Mép phải ${rect.text}`).toBeLessThanOrEqual(viewportWidth + 0.5);
  }
  expect(metrics.horizontalOverflow, 'Mục điều hướng không được tràn scrollWidth').toEqual([]);
  expect(metrics.labelOverflows, 'Nhãn chữ không được vượt khỏi khung mục điều hướng').toEqual([]);
  expect(metrics.smallFonts, `Cỡ chữ nhãn phải >= ${minFontPx}px`).toEqual([]);
  expect(metrics.overlaps, 'Các mục điều hướng cạnh nhau không được đè lên nhau').toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  if (checkFooter && viewportWidth < 768) {
    await page.evaluate(() =>
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
    );
    const footer = (await page.locator('.profile-footer-links').boundingBox())!;
    const dock = (await nav.boundingBox())!;
    expect(footer.y + footer.height).toBeLessThanOrEqual(dock.y + 1);
  }
}
