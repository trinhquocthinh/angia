// driver.js gắn class `driver-active-element` vào phần tử đang khoanh sáng; chuỗi này còn nguyên sau minify.
const DRIVER_SIGNATURE = 'driver-active-element';

interface RouteFiles {
  route: string;
  files: string[];
}

/** TC-863: liệt kê chunk trong gói ban đầu của route có chứa driver.js; rỗng nghĩa là đạt. */
export function findDriverInInitialBundle(
  routes: RouteFiles[],
  contentOf: (file: string) => string,
): string[] {
  return routes.flatMap(({ route, files }) =>
    files.flatMap((file) =>
      contentOf(file).includes(DRIVER_SIGNATURE) ? [`${route}: ${file} chứa driver.js`] : [],
    ),
  );
}
