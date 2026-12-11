import { afterEach, describe, expect, it, vi } from 'vitest';
import { readGlucoseUnitPreference, writeGlucoseUnitPreference } from './glucoseUnitPreference';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    store,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

describe('TC-056 nhớ đơn vị đường huyết theo gia đình và hồ sơ', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lưu và đọc đúng đơn vị theo khóa angia-glucose-unit:familyId:profileId, cô lập giữa các hồ sơ và gia đình', () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);

    writeGlucoseUnitPreference('fam-1', 'prof-1', 'mg/dL');
    expect(storage.store.get('angia-glucose-unit:fam-1:prof-1')).toBe('mg/dL');
    expect(readGlucoseUnitPreference('fam-1', 'prof-1')).toBe('mg/dL');
    expect(readGlucoseUnitPreference('fam-1', 'prof-2')).toBe('');
    expect(readGlucoseUnitPreference('fam-2', 'prof-1')).toBe('');

    writeGlucoseUnitPreference('fam-1', 'prof-1', 'mmol/L');
    expect(readGlucoseUnitPreference('fam-1', 'prof-1')).toBe('mmol/L');
  });

  it('từ chối giá trị lạ và an toàn khi localStorage ném lỗi', () => {
    const storage = createMemoryStorage();
    storage.store.set('angia-glucose-unit:fam-1:prof-1', 'invalid-unit');
    vi.stubGlobal('localStorage', storage);
    expect(readGlucoseUnitPreference('fam-1', 'prof-1')).toBe('');

    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(readGlucoseUnitPreference('fam-1', 'prof-1')).toBe('');
    expect(() => writeGlucoseUnitPreference('fam-1', 'prof-1', 'mg/dL')).not.toThrow();
  });
});
