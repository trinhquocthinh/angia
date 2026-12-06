import { describe, expect, it } from 'vitest';
import { parseSeedDemoOptions } from './parseSeedDemoOptions.js';
const env = { DATABASE_OWNER_URL: 'postgres://angia_dev:secret@localhost/angia_dev' };
describe('Tham số seed demo', () => {
  it('Mặc định bốn tuần, chấp nhận nhiều chủ hộ và bỏ tên trùng', () => {
    expect(
      parseSeedDemoOptions(['--env', 'dev', '--owner', 'chuho', '--owner', 'khac', '--owner', 'chuho'], env),
    ).toEqual({ env: 'dev', owners: ['chuho', 'khac'], weeks: 4, databaseOwnerUrl: env.DATABASE_OWNER_URL });
  });
  it.each(['0', '9', '1.5', 'abc', '', '4e0'])('Từ chối số tuần không hợp lệ: %s', (weeks) => {
    expect(() => parseSeedDemoOptions(['--env', 'sit', '--owner', 'chuho', '--weeks', weeks], env)).toThrow();
  });
  it.each(['prod', 'test', ''])('Từ chối môi trường %s', (target) => {
    expect(() => parseSeedDemoOptions(['--env', target, '--owner', 'chuho'], env)).toThrow();
  });
  it.each([
    'postgres://u:p@localhost/angia_%70rod',
    'postgres://u:p@localhost/angia_dev?application_name=prod',
  ])('Từ chối URL chứa prod: %s', (url) => {
    expect(() =>
      parseSeedDemoOptions(['--env', 'dev', '--owner', 'chuho'], { DATABASE_OWNER_URL: url }),
    ).toThrow();
  });
  it('Từ chối URL prod, chủ hộ rỗng và tham số lạ', () => {
    expect(() =>
      parseSeedDemoOptions(['--env', 'dev', '--owner', 'chuho'], {
        DATABASE_OWNER_URL: 'postgres://u:p@localhost/angia_%70rod',
      }),
    ).toThrow();
    expect(() => parseSeedDemoOptions(['--env', 'dev', '--owner', ' '], env)).toThrow();
    expect(() => parseSeedDemoOptions(['--env', 'dev', '--unknown'], env)).toThrow();
  });
});
