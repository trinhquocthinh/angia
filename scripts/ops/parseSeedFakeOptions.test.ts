import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseSeedFakeOptions } from './parseSeedFakeOptions.js';
import { SeedFakeError } from './SeedFakeError.js';

const REPO_ROOT = resolve('/tmp/angia-fake-repo-root');
const SAFE_URL = 'postgresql://angia_sit:secret@db.local:5432/angia_sit';

describe('TC-879: phân tích tham số lệnh ops:seed-fake', () => {
  it.each(['dev', 'sit', 'test'] as const)(
    'TC-879: chấp nhận --env %s hợp lệ khi không truyền --credentials-file',
    (env) => {
      const options = parseSeedFakeOptions(['--env', env], { DATABASE_OWNER_URL: SAFE_URL }, REPO_ROOT);
      expect(options).toEqual({
        env,
        databaseOwnerUrl: SAFE_URL,
      });
    },
  );

  it('TC-879: cấm cứng --env prod và từ chối thiếu hoặc sai --env', () => {
    expect(() =>
      parseSeedFakeOptions(['--env', 'prod'], { DATABASE_OWNER_URL: SAFE_URL }, REPO_ROOT),
    ).toThrow(SeedFakeError);
    expect(() =>
      parseSeedFakeOptions(['--env', 'PROD'], { DATABASE_OWNER_URL: SAFE_URL }, REPO_ROOT),
    ).toThrow(SeedFakeError);
    expect(() => parseSeedFakeOptions([], { DATABASE_OWNER_URL: SAFE_URL }, REPO_ROOT)).toThrow(
      SeedFakeError,
    );
    expect(() =>
      parseSeedFakeOptions(['--env', 'staging'], { DATABASE_OWNER_URL: SAFE_URL }, REPO_ROOT),
    ).toThrow(SeedFakeError);
  });

  it.each([
    undefined,
    '',
    'not-a-url',
    'http://angia_sit:secret@db.local/angia_sit',
    'postgresql://angia_prod:secret@db.local:5432/angia_sit',
    'postgresql://ANGIA_PROD:secret@db.local:5432/angia_sit',
    'postgresql://angia_sit:secret@prod-db.internal:5432/angia_sit',
    'postgresql://angia_sit:secret@db.local:5432/angia_prod',
    'postgresql://angia_sit:secret@db.local:5432/angia_PROD',
    'postgresql://angia_%70rod:secret@db.local:5432/angia_sit',
  ])('TC-879: chặn DATABASE_OWNER_URL không hợp lệ hoặc chứa prod (%s)', (url) => {
    expect(() => parseSeedFakeOptions(['--env', 'sit'], { DATABASE_OWNER_URL: url }, REPO_ROOT)).toThrow(
      SeedFakeError,
    );
  });

  it('TC-879: chặn --credentials-file nằm bên trong repoRoot và chấp nhận đường dẫn bên ngoài', () => {
    const insideDirect = join(REPO_ROOT, 'creds.json');
    const insideNested = join(REPO_ROOT, 'tmp', 'creds.json');
    const outsideSibling = resolve(REPO_ROOT, '..', 'angia-sit-creds.json');

    expect(() =>
      parseSeedFakeOptions(
        ['--env', 'sit', '--credentials-file', REPO_ROOT],
        { DATABASE_OWNER_URL: SAFE_URL },
        REPO_ROOT,
      ),
    ).toThrow(SeedFakeError);
    expect(() =>
      parseSeedFakeOptions(
        ['--env', 'sit', '--credentials-file', insideDirect],
        { DATABASE_OWNER_URL: SAFE_URL },
        REPO_ROOT,
      ),
    ).toThrow(SeedFakeError);
    expect(() =>
      parseSeedFakeOptions(
        ['--env', 'sit', '--credentials-file', insideNested],
        { DATABASE_OWNER_URL: SAFE_URL },
        REPO_ROOT,
      ),
    ).toThrow(SeedFakeError);
    expect(() =>
      parseSeedFakeOptions(
        ['--env', 'sit', '--credentials-file', '   '],
        { DATABASE_OWNER_URL: SAFE_URL },
        REPO_ROOT,
      ),
    ).toThrow(SeedFakeError);

    const allowed = parseSeedFakeOptions(
      ['--env', 'sit', '--credentials-file', outsideSibling],
      { DATABASE_OWNER_URL: SAFE_URL },
      REPO_ROOT,
    );
    expect(allowed.credentialsFile).toBe(outsideSibling);
  });
});
