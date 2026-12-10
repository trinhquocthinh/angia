import { describe, expect, it } from 'vitest';
import { readSitConfig } from './readSitConfig.js';

const env = {
  E2E_BASE_URL: 'https://sit.example.invalid',
  E2E_FAMILY_ID: '11111111-1111-4111-8111-111111111111',
  E2E_STORAGE_STATE: '/tmp/angia-e2e/auth.json',
};

describe('Phạm vi E2E SIT trước mọi thao tác ghi/xóa', () => {
  it('TC-092/093: nhận origin HTTPS, UUID gia đình và đường dẫn phiên', () => {
    expect(readSitConfig(env)).toEqual({
      baseURL: env.E2E_BASE_URL,
      familyId: env.E2E_FAMILY_ID,
      storageState: env.E2E_STORAGE_STATE,
    });
  });
  it.each([
    'https://angen.famizi.vn',
    'https://sit.example.invalid/',
    'https://sit.example.invalid?query=1',
    'https://sit.example.invalid#fragment',
    'không phải URL',
    'https://user:password@sit.example.invalid',
    'http://sit.example.invalid',
    'https://sit.example.invalid/api',
  ])('TC-092/093: từ chối origin không hợp lệ hoặc Production trước khi gọi API (%s)', (url) => {
    expect(() => readSitConfig({ ...env, E2E_BASE_URL: url })).toThrow('E2E_BASE_URL');
  });
  it('TC-092/093: thiếu E2E_BASE_URL phải thất bại', () => {
    expect(() => readSitConfig({ ...env, E2E_BASE_URL: undefined })).toThrow('E2E_BASE_URL');
  });
  it.each(['E2E_FAMILY_ID', 'E2E_STORAGE_STATE'])(
    'TC-092/093: thiếu %s phải thất bại, không bỏ qua test',
    (key) => {
      expect(() => readSitConfig({ ...env, [key]: '' })).toThrow(key);
    },
  );
  it('TC-092/093: từ chối family ID sai định dạng', () => {
    expect(() => readSitConfig({ ...env, E2E_FAMILY_ID: 'wrong-family' })).toThrow('E2E_FAMILY_ID');
  });
});
