import { describe, expect, it, vi } from 'vitest';
import { ProfileTabsMore } from './ProfileTabsMore';

describe('nhóm Thêm truy cập bằng bàn phím', () => {
  it('đóng menu bằng Esc và đưa focus về nút mở', () => {
    const focus = vi.fn();
    const preventDefault = vi.fn();
    const details = { open: true, querySelector: () => ({ focus }) };
    const menu = ProfileTabsMore({ label: 'Thêm', active: false, children: null });
    menu.props.onKeyDown({
      key: 'Escape',
      preventDefault,
      currentTarget: details,
    });
    expect(details.open).toBe(false);
    expect(focus).toHaveBeenCalledOnce();
    expect(preventDefault).toHaveBeenCalledOnce();
  });

  it('giữ menu mở khi nhấn phím điều hướng', () => {
    const focus = vi.fn();
    const preventDefault = vi.fn();
    const details = { open: true, querySelector: () => ({ focus }) };
    const menu = ProfileTabsMore({ label: 'Thêm', active: false, children: null });
    menu.props.onKeyDown({
      key: 'Tab',
      preventDefault,
      currentTarget: details,
    });
    expect(details.open).toBe(true);
    expect(preventDefault).not.toHaveBeenCalled();
    expect(focus).not.toHaveBeenCalled();
  });

  it('đóng menu khi chọn liên kết', () => {
    const focus = vi.fn();
    const details = { open: true, querySelector: () => ({ focus }) };
    const menu = ProfileTabsMore({ label: 'Đau nhức', active: true, children: null });
    menu.props.onClick({
      target: { closest: () => ({ tagName: 'A' }) },
      currentTarget: details,
    });
    expect(details.open).toBe(false);
    expect(focus).toHaveBeenCalledOnce();
  });

  it('để nút mở menu hoạt động khi không chọn liên kết', () => {
    const focus = vi.fn();
    const details = { open: true, querySelector: () => ({ focus }) };
    const menu = ProfileTabsMore({ label: 'Thêm', active: false, children: null });
    menu.props.onClick({
      target: { closest: () => null },
      currentTarget: details,
    });
    expect(details.open).toBe(true);
    expect(focus).not.toHaveBeenCalled();
  });
});
