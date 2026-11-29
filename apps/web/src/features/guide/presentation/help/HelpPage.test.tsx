import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { HelpPageView } from './HelpPageView';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    search,
    ...props
  }: ComponentProps<'a'> & { to: string; search?: Record<string, unknown> }) => {
    const query = search
      ? `?${new URLSearchParams(Object.entries(search).map(([k, v]) => [k, String(v)])).toString()}`
      : '';
    return <a {...props} href={`${to}${query}`} />;
  },
}));

describe('HelpPageView', () => {
  it('TC-866: hiển thị đủ 3 tab vai trò, mục lục, câu BR-041 và nút Xem lại hướng dẫn nhanh khi đã có nhà', () => {
    const html = renderToStaticMarkup(
      <HelpPageView
        role="owner"
        viewport="desktop"
        hasFamily
        onSelectRole={vi.fn()}
        onSelectViewport={vi.fn()}
      />,
    );

    expect(html).toContain('Hướng dẫn sử dụng');
    expect(html).toContain('Chủ hộ');
    expect(html).toContain('Đồng quản lý');
    expect(html).toContain('Thành viên');
    expect(html).toContain('Xem lại hướng dẫn nhanh');
    expect(html).toContain('href="/?tour=1"');
    expect(html).toContain('Bước 1');
    expect(html).toContain('Theo dõi lịch nhắc theo buổi');
    expect(html).toContain('Bước 2');
    expect(html).toContain('Đã tải lên thì không che lại được — che sai thì xóa chứng từ và tải lại.');
    expect(html).toContain('/images/guide/today-desktop.png');
    expect(html).toContain('/images/guide/upload-desktop.png');
    expect(html).toContain('/images/guide/household-desktop.png');
  });

  it('TC-866: đổi sang vai trò Thành viên và chế độ ảnh Điện thoại cập nhật đúng mục và src ảnh', () => {
    const html = renderToStaticMarkup(
      <HelpPageView
        role="member"
        viewport="mobile"
        hasFamily
        onSelectRole={vi.fn()}
        onSelectViewport={vi.fn()}
      />,
    );

    expect(html).toContain('3 mục');
    expect(html).toContain('Hồ sơ của tôi');
    expect(html).toContain('/images/guide/my-profile-mobile.png');
    expect(html).toContain('/images/guide/today-mobile.png');
    expect(html).not.toContain('/images/guide/upload-mobile.png');
  });

  it('TC-866: tài khoản chưa có nhà ẩn nút Xem lại hướng dẫn nhanh và hiện chú thích tạo/tham gia nhà', () => {
    const html = renderToStaticMarkup(
      <HelpPageView
        role="owner"
        viewport="desktop"
        hasFamily={false}
        onSelectRole={vi.fn()}
        onSelectViewport={vi.fn()}
      />,
    );

    expect(html).not.toContain('href="/?tour=1"');
    expect(html).not.toContain('Xem lại hướng dẫn nhanh');
    expect(html).toContain('Tạo nhà hoặc tham gia nhà');
  });
});
