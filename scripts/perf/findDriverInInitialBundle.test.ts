import { describe, expect, it } from 'vitest';
import { findDriverInInitialBundle } from './findDriverInInitialBundle.js';

const contents: Record<string, string> = {
  'assets/route.js': 'export const a=1;',
  'assets/driver.js': 'const cls="driver-active-element";',
};
const contentOf = (file: string) => contents[file] ?? '';

describe('findDriverInInitialBundle', () => {
  it('TC-863: gói ban đầu không chứa driver.js thì trả về rỗng', () => {
    const routes = [{ route: 'src/app/routes/index.tsx', files: ['assets/route.js'] }];
    expect(findDriverInInitialBundle(routes, contentOf)).toEqual([]);
  });

  it('TC-863: phát hiện driver.js lọt vào gói ban đầu của route', () => {
    const routes = [{ route: 'src/app/routes/index.tsx', files: ['assets/route.js', 'assets/driver.js'] }];
    expect(findDriverInInitialBundle(routes, contentOf)).toEqual([
      'src/app/routes/index.tsx: assets/driver.js chứa driver.js',
    ]);
  });
});
