import { expect, it } from 'vitest';
import { evaluateRegistrationQuota } from './evaluateRegistrationQuota.js';

const now = 100_000_000;
it('hai account trong 5 phút chặn và đợi tới account gây đầy hết hạn', () => {
  expect(evaluateRegistrationQuota([now - 1000, now - 2000], now)).toEqual({
    blocked: true,
    retryAfterSeconds: 298,
  });
});
it('cửa sổ trượt không được reset ở ranh giới 5 phút hay giờ', () => {
  const boundary = 3_600_000;
  expect(evaluateRegistrationQuota([boundary - 1, boundary - 2], boundary + 1).blocked).toBe(true);
});
it('sự kiện đúng mốc hết hạn không chiếm quota', () => {
  expect(evaluateRegistrationQuota([now - 300_000, now - 300_001], now)).toEqual({
    blocked: false,
    retryAfterSeconds: 0,
  });
});
it('năm account trong giờ hoặc mười account trong ngày vẫn chặn khi burst đã hết', () => {
  expect(
    evaluateRegistrationQuota(
      Array.from({ length: 5 }, (_, i) => now - 600_000 - i * 1000),
      now,
    ),
  ).toEqual({ blocked: true, retryAfterSeconds: 2996 });
  expect(
    evaluateRegistrationQuota(
      Array.from({ length: 10 }, (_, i) => now - 7_200_000 - i * 1000),
      now,
    ),
  ).toEqual({ blocked: true, retryAfterSeconds: 79191 });
});
it('khi nhiều quota đầy phải chờ mức dài nhất; dưới quota được đi tiếp', () => {
  expect(
    evaluateRegistrationQuota(
      Array.from({ length: 10 }, (_, i) => now - i * 1000),
      now,
    ).retryAfterSeconds,
  ).toBe(86391);
  expect(evaluateRegistrationQuota([], now).blocked).toBe(false);
});
