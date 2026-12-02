import { expect, it } from 'vitest';
import { createRegistrationBlockCache } from './createRegistrationBlockCache.js';

it('giữ block tới hết hạn, không kéo dài khóa khi đọc lặp', () => {
  let now = 0;
  const cache = createRegistrationBlockCache(() => now, 2);
  cache.block('ip', 5);
  expect(cache.get('ip')).toBe(5);
  now = 4100;
  expect(cache.get('ip')).toBe(1);
  now = 5000;
  expect(cache.get('ip')).toBeNull();
});
it('dung lượng hữu hạn; mất cache không cấp quyền vượt nguồn quota', () => {
  const cache = createRegistrationBlockCache(() => 0, 2);
  cache.block('one', 10);
  cache.block('two', 10);
  cache.block('three', 10);
  expect(cache.get('one')).toBeNull();
  expect(cache.get('two')).toBe(10);
  expect(cache.get('three')).toBe(10);
});
