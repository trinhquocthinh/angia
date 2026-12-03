import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadApiConfig } from './loadApiConfig.js';

const validMasterKey = `k1:${Buffer.alloc(32, 7).toString('base64')}`;

const env = {
  STACK: 'dev',
  DATABASE_URL: 'postgres://localhost/angia',
  S3_ENDPOINT: 'http://localhost:3900',
  S3_REGION: 'garage',
  S3_BUCKET: 'angia',
  S3_ACCESS_KEY_ID: 'key',
  S3_SECRET_ACCESS_KEY: 'secret',
  S3_FORCE_PATH_STYLE: 'true',
  OIDC_ISSUER_URL: 'https://issuer.test',
  OIDC_CLIENT_ID: 'client',
  OIDC_CLIENT_SECRET: 'secret',
  OIDC_REDIRECT_URI: 'http://localhost:5173/api/auth/callback',
  SESSION_COOKIE_SECRET: 'a'.repeat(48),
  USERNAME_HASH_SECRET: 'u'.repeat(48),
  INVITATION_ENCRYPTION_KEY: 'i'.repeat(48),
  HEALTH_DATA_MASTER_KEYS: validMasterKey,
  ADMIN_GROUP_NAME: 'admin',
  APP_BASE_URL: 'http://localhost:5173',
  REGISTRATION_POW_SECRET: 'p'.repeat(48),
};
describe('Origin ứng dụng trong cấu hình API', () => {
  it('yêu cầu URL cấu hình rõ ràng, không suy ra từ header người gọi', () => {
    expect(loadApiConfig(env).APP_BASE_URL).toBe('http://localhost:5173');
    expect(() => loadApiConfig({ ...env, APP_BASE_URL: undefined })).toThrow();
    expect(() => loadApiConfig({ ...env, APP_BASE_URL: 'bogus' })).toThrow();
  });
});

describe('Ngưỡng quota tài nguyên gia đình (SPEC-030, BR-043)', () => {
  it('mặc định 2 GiB, 100 ảnh/ngày, 10 chứng từ chờ worker, 10 thao tác nặng/phút', () => {
    const config = loadApiConfig(env);
    expect(config.QUOTA_FAMILY_STORAGE_BYTES).toBe(2147483648);
    expect(config.QUOTA_FAMILY_DAILY_UPLOADS).toBe(100);
    expect(config.QUOTA_FAMILY_PENDING_JOBS).toBe(10);
    expect(config.RATE_LIMIT_HEAVY_PER_MINUTE).toBe(10);
  });

  it('chỉ nhận số nguyên dương', () => {
    for (const name of [
      'QUOTA_FAMILY_STORAGE_BYTES',
      'QUOTA_FAMILY_DAILY_UPLOADS',
      'QUOTA_FAMILY_PENDING_JOBS',
      'RATE_LIMIT_HEAVY_PER_MINUTE',
    ]) {
      for (const value of ['0', '-1', '1.5'])
        expect(() => loadApiConfig({ ...env, [name]: value })).toThrow();
    }
    expect(loadApiConfig({ ...env, QUOTA_FAMILY_PENDING_JOBS: '3' }).QUOTA_FAMILY_PENDING_JOBS).toBe(3);
  });
});

describe('Ân hạn dọn thư mục tạm upload mồ côi (F08b, nợ #21)', () => {
  it('mặc định 15 phút; chỉ nhận số nguyên dương', () => {
    expect(loadApiConfig(env).UPLOAD_ORPHAN_GRACE_MINUTES).toBe(15);
    expect(loadApiConfig({ ...env, UPLOAD_ORPHAN_GRACE_MINUTES: '30' }).UPLOAD_ORPHAN_GRACE_MINUTES).toBe(30);
    for (const value of ['0', '-1', '1.5'])
      expect(() => loadApiConfig({ ...env, UPLOAD_ORPHAN_GRACE_MINUTES: value })).toThrow();
  });
});

describe('Địa chỉ ocr-mask cho gợi ý vùng che (SPEC-083, BR-085)', () => {
  it('mặc định trống (tắt tính năng); nhận URL hợp lệ; từ chối chuỗi không phải URL', () => {
    expect(loadApiConfig(env).OCR_MASK_URL).toBe('');
    expect(loadApiConfig({ ...env, OCR_MASK_URL: 'http://ocr-mask:8000' }).OCR_MASK_URL).toBe(
      'http://ocr-mask:8000',
    );
    expect(() => loadApiConfig({ ...env, OCR_MASK_URL: 'ocr-mask' })).toThrow();
  });
});

describe('Dải proxy tin cậy để lấy IP client (SPEC-078, Tech Spec §10.4)', () => {
  it('mặc định rỗng; tách danh sách phân cách dấu phẩy, bỏ khoảng trắng', () => {
    expect(loadApiConfig(env).TRUSTED_PROXY_CIDRS).toEqual([]);
    expect(
      loadApiConfig({ ...env, TRUSTED_PROXY_CIDRS: ' 172.18.0.0/16, fd00::/8 ,' }).TRUSTED_PROXY_CIDRS,
    ).toEqual(['172.18.0.0/16', 'fd00::/8']);
  });
});

describe('Trần AI theo gia đình (SPEC-031, BR-018)', () => {
  it('TC-652: không còn AI_ESTIMATED_COST_USD, AI_DEFAULT_FAMILY_MONTHLY_CAP_USD; có đặt cũng bị bỏ qua', () => {
    const config = loadApiConfig({
      ...env,
      AI_ESTIMATED_COST_USD: '0',
      AI_DEFAULT_FAMILY_MONTHLY_CAP_USD: '-1',
    });
    expect(config).not.toHaveProperty('AI_ESTIMATED_COST_USD');
    expect(config).not.toHaveProperty('AI_DEFAULT_FAMILY_MONTHLY_CAP_USD');
  });
  it('CP5.5: mặc định trần $10, 10 lượt/gia đình, dự phòng 15%, chi phí khởi đầu 0.001594/lượt', () => {
    expect(loadApiConfig(env)).toMatchObject({
      AI_DEFAULT_MONTHLY_CAP_USD: 10,
      SCAN_QUOTA_DEFAULT_MONTHLY: 10,
      SCAN_QUOTA_RESERVE_PERCENT: 15,
      SCAN_QUOTA_INITIAL_COST_PER_SCAN_USD: '0.001594',
    });
    // Dự phòng 100% làm phép chia (1 − dự phòng) bằng 0 khi tính USD cần nâng trần.
    expect(() => loadApiConfig({ ...env, SCAN_QUOTA_RESERVE_PERCENT: '100' })).toThrow();
    expect(loadApiConfig({ ...env, SCAN_QUOTA_RESERVE_PERCENT: '99' }).SCAN_QUOTA_RESERVE_PERCENT).toBe(99);
    expect(() => loadApiConfig({ ...env, SCAN_QUOTA_INITIAL_COST_PER_SCAN_USD: '1e-3' })).toThrow();
  });
});

describe('Cờ thiết lập mật khẩu trước cutover', () => {
  it('TC-902: mặc định false, chỉ nhận true hoặc false', () => {
    expect(loadApiConfig(env).LOCAL_ENROLLMENT_ENABLED).toBe(false);
    expect(loadApiConfig({ ...env, LOCAL_ENROLLMENT_ENABLED: 'true' }).LOCAL_ENROLLMENT_ENABLED).toBe(true);
    expect(loadApiConfig({ ...env, LOCAL_ENROLLMENT_ENABLED: 'false' }).LOCAL_ENROLLMENT_ENABLED).toBe(false);
    for (const value of ['1', 'TRUE', ''])
      expect(() => loadApiConfig({ ...env, LOCAL_ENROLLMENT_ENABLED: value })).toThrow();
  });
});

it('TC-773: yêu cầu khóa mã hóa lời mời độc lập, không nhận khóa ngắn hoặc thiếu', () => {
  expect(() => loadApiConfig({ ...env, INVITATION_ENCRYPTION_KEY: undefined })).toThrow();
  expect(() => loadApiConfig({ ...env, INVITATION_ENCRYPTION_KEY: 'short' })).toThrow();
});

it('TC-827: yêu cầu khóa băm tên đăng nhập độc lập tối thiểu 32 ký tự', () => {
  expect(() => loadApiConfig({ ...env, USERNAME_HASH_SECRET: undefined })).toThrow();
  expect(() => loadApiConfig({ ...env, USERNAME_HASH_SECRET: 'short' })).toThrow();
});

describe('Cấu hình Google OIDC', () => {
  it('mặc định trống (tắt Google OIDC); khai báo đủ cả bộ thì nhận; khai báo thiếu bộ thì lỗi', () => {
    expect(loadApiConfig(env)).toMatchObject({
      GOOGLE_ISSUER_URL: 'https://accounts.google.com',
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
      GOOGLE_REDIRECT_URI: '',
    });
    expect(
      loadApiConfig({
        ...env,
        GOOGLE_CLIENT_ID: 'google-client',
        GOOGLE_CLIENT_SECRET: 'google-secret',
        GOOGLE_REDIRECT_URI: 'http://localhost:5173/api/auth/google/callback',
      }),
    ).toMatchObject({
      GOOGLE_CLIENT_ID: 'google-client',
      GOOGLE_CLIENT_SECRET: 'google-secret',
      GOOGLE_REDIRECT_URI: 'http://localhost:5173/api/auth/google/callback',
    });
    expect(() => loadApiConfig({ ...env, GOOGLE_CLIENT_ID: 'only-id' })).toThrow();
    expect(() => loadApiConfig({ ...env, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'sec' })).toThrow();
    expect(() =>
      loadApiConfig({
        ...env,
        GOOGLE_CLIENT_ID: 'id',
        GOOGLE_CLIENT_SECRET: 'sec',
        GOOGLE_REDIRECT_URI: 'not-a-url',
      }),
    ).toThrow();
  });
});

describe('Khóa chủ mã hóa dữ liệu sức khỏe trong cấu hình API (SPEC-087, BR-088)', () => {
  it('TC-943: ưu tiên HEALTH_DATA_MASTER_KEYS_FILE và từ chối thiếu, sai độ dài, trùng kek_id hoặc trùng secret', () => {
    const dir = mkdtempSync(join(tmpdir(), 'angia-api-kek-'));
    try {
      const filePath = join(dir, 'master-keys');
      const fileKey = `file-k2:${Buffer.alloc(32, 9).toString('base64')}`;
      writeFileSync(filePath, `${fileKey}\n`);

      const config = loadApiConfig({
        ...env,
        HEALTH_DATA_MASTER_KEYS_FILE: filePath,
        HEALTH_DATA_MASTER_KEYS: validMasterKey,
      });
      expect(config.healthDataMasterKeys.active.kekId).toBe('file-k2');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }

    expect(() => loadApiConfig({ ...env, HEALTH_DATA_MASTER_KEYS: undefined })).toThrow();
    expect(() =>
      loadApiConfig({ ...env, HEALTH_DATA_MASTER_KEYS: `k1:${Buffer.alloc(16, 1).toString('base64')}` }),
    ).toThrow();
    expect(() =>
      loadApiConfig({ ...env, HEALTH_DATA_MASTER_KEYS: `${validMasterKey},${validMasterKey}` }),
    ).toThrow();

    const collidingSecret = 'collision-secret-32-bytes-exact!';
    const collidingB64 = Buffer.from(collidingSecret, 'utf8').toString('base64');
    expect(() =>
      loadApiConfig({
        ...env,
        SESSION_COOKIE_SECRET: collidingSecret,
        HEALTH_DATA_MASTER_KEYS: `k1:${collidingB64}`,
      }),
    ).toThrow();
    expect(() =>
      loadApiConfig({
        ...env,
        INVITATION_ENCRYPTION_KEY: collidingSecret,
        HEALTH_DATA_MASTER_KEYS: `k1:${collidingB64}`,
      }),
    ).toThrow();
    expect(() =>
      loadApiConfig({
        ...env,
        USERNAME_HASH_SECRET: collidingSecret,
        HEALTH_DATA_MASTER_KEYS: `k1:${collidingB64}`,
      }),
    ).toThrow();
  });
});

describe('Mã đo lường Google Analytics 4 trong cấu hình API', () => {
  it('mặc định rỗng (tắt); nhận mã G-* hợp lệ; từ chối định dạng sai', () => {
    expect(loadApiConfig(env).GA_MEASUREMENT_ID).toBe('');
    expect(loadApiConfig({ ...env, GA_MEASUREMENT_ID: 'G-ABCD1234EF' }).GA_MEASUREMENT_ID).toBe(
      'G-ABCD1234EF',
    );
    for (const bad of ['UA-12345-1', 'G-abc', 'G-123', 'G-AB<script>', 'GTM-ABC123']) {
      expect(() => loadApiConfig({ ...env, GA_MEASUREMENT_ID: bad })).toThrow();
    }
  });
});
