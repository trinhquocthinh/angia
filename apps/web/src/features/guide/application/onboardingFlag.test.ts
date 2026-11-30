import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasOnboardingFlag, markOnboardingFlag } from './onboardingFlag';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    store,
  };
}

describe('onboardingFlag', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('TC-865: đọc và ghi cờ phiên theo đúng khóa tài khoản', () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('sessionStorage', storage);

    expect(hasOnboardingFlag('acc-1')).toBe(false);
    markOnboardingFlag('acc-1');
    expect(storage.store.get('angia:onboarding-done:acc-1')).toBe('1');
    expect(hasOnboardingFlag('acc-1')).toBe(true);
    expect(hasOnboardingFlag('acc-2')).toBe(false);
  });

  it('TC-865: an toàn không ném lỗi khi sessionStorage bị chặn hoặc vắng mặt', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    });

    expect(() => markOnboardingFlag('acc-1')).not.toThrow();
    expect(hasOnboardingFlag('acc-1')).toBe(false);
  });
});
