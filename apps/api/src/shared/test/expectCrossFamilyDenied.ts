import { expect } from 'vitest';

// Hồ sơ nhóm khác và ID không tồn tại phải không phân biệt được qua response.
// Route danh sách không có ID trả 200 rỗng thay vì 404.
export async function expectCrossFamilyDenied(
  other: () => Response | Promise<Response>,
  missing: () => Response | Promise<Response>,
  status = 404,
) {
  const [a, b] = await Promise.all([other(), missing()]);
  expect(a.status).toBe(status);
  expect(b.status).toBe(status);
  expect(await a.json()).toEqual(await b.json());
}
