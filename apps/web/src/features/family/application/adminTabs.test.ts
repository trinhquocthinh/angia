import { describe, expect, it } from 'vitest';
import { adminTabs } from './adminTabs';
import { parseAdminTab, resolveAdminTab } from './parseAdminTab';

describe('adminTabs', () => {
  it('trả về đủ 4 mục điều hướng trang quản trị đúng thứ tự', () => {
    expect(adminTabs().map((tab) => tab.key)).toEqual(['overview', 'families', 'stats', 'audit']);
  });

  it('phân tích tham số tab hợp lệ và bỏ qua giá trị lạ', () => {
    expect(parseAdminTab('overview')).toBe('overview');
    expect(parseAdminTab('families')).toBe('families');
    expect(parseAdminTab('stats')).toBe('stats');
    expect(parseAdminTab('audit')).toBe('audit');
    expect(parseAdminTab('unknown')).toBeUndefined();
    expect(parseAdminTab(123)).toBeUndefined();
    expect(parseAdminTab(undefined)).toBeUndefined();
  });

  it('mặc định chọn tab Tổng quan & AI khi không truyền tham số', () => {
    expect(resolveAdminTab(undefined)).toBe('overview');
    expect(resolveAdminTab('audit')).toBe('audit');
  });
});
