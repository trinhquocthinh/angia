import { describe, expect, it } from 'vitest';
import { toCourseConflictErrorJson } from './toCourseConflictErrorJson.js';

describe('toCourseConflictErrorJson (TC-957)', () => {
  it('TC-957: ném lỗi nếu nameNormalized vô tình chứa blind index hmac1.*', () => {
    expect(() =>
      toCourseConflictErrorJson([
        { itemIndexes: [0], nameNormalized: `hmac1.${'a'.repeat(64)}`, courses: [] },
      ]),
    ).toThrow();
  });

  it('TC-957: trả JSON xung đột hợp lệ với tên chuẩn hóa con người khi an toàn', () => {
    const [body, status] = toCourseConflictErrorJson([
      { itemIndexes: [0], nameNormalized: 'amlodipin 5mg', courses: [] },
    ]);
    expect(status).toBe(409);
    expect(JSON.stringify(body)).not.toContain('hmac1.');
  });
});
