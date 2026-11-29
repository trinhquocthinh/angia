import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { useHouseholdInvitationLink } from '../../application/useHouseholdInvitationLink';
import { HouseholdInvitationLinkContent } from './HouseholdInvitationLinkContent';

type Model = ReturnType<typeof useHouseholdInvitationLink>;

function createModel(overrides: Partial<Model> = {}): Model {
  return {
    phase: 'join_family',
    role: 'member',
    message: null,
    busy: false,
    accepted: false,
    terminal: false,
    error: null,
    canRetry: false,
    invitationToken: 'token',
    accept: vi.fn(),
    decline: vi.fn(),
    retry: vi.fn(),
    ...overrides,
  };
}

describe('Trình bày màn nhận lời mời vào nhà (/invite)', () => {
  it('hiện thẻ vai trò, nút chính Nhận lời mời và nút phụ Không nhận tách biệt rõ', () => {
    const html = renderToStaticMarkup(
      <HouseholdInvitationLinkContent model={createModel()} csrfToken="csrf" refresh={vi.fn()} />,
    );
    expect(html).toContain('Nhận lời mời vào nhà');
    expect(html).toContain('Bạn được mời tham gia một nhà với vai trò Thành viên.');
    expect(html).toContain('household-invite-link-role-card');
    expect(html).toContain('household-invite-link-primary');
    expect(html).toContain('household-invite-link-secondary');
    expect(html).toContain('data-split="true"');
    expect(html).toContain('Không nhận');
  });

  it('hiện đúng vai trò Đồng quản lý khi lời mời là main', () => {
    const html = renderToStaticMarkup(
      <HouseholdInvitationLinkContent
        model={createModel({ role: 'main' })}
        csrfToken="csrf"
        refresh={vi.fn()}
      />,
    );
    expect(html).toContain('Đồng quản lý');
    expect(html).toContain('Quản lý hồ sơ sức khỏe và thành viên trong nhà');
  });

  it('hiện khung cảnh báo đúng role alert và nút Về trang chủ khi lời mời lỗi', () => {
    const html = renderToStaticMarkup(
      <HouseholdInvitationLinkContent
        model={createModel({
          phase: 'error',
          message: 'Lời mời không còn dùng được. Hãy nhờ người mời gửi link mới.',
        })}
        csrfToken="csrf"
        refresh={vi.fn()}
      />,
    );
    expect(html).toContain('household-invite-link-alert');
    expect(html).toContain(
      '<p role="alert" class="text-danger">Lời mời không còn dùng được. Hãy nhờ người mời gửi link mới.</p>',
    );
    expect(html).toContain('Về trang chủ');
    expect(html).toContain('data-split="false"');
  });

  it('hiện trạng thái đang kiểm tra lời mời không kèm nút hành động', () => {
    const html = renderToStaticMarkup(
      <HouseholdInvitationLinkContent
        model={createModel({ phase: 'inspecting' })}
        csrfToken="csrf"
        refresh={vi.fn()}
      />,
    );
    expect(html).toContain('Đang kiểm tra lời mời…');
    expect(html).not.toContain('Nhận lời mời</button>');
    expect(html).not.toContain('Về trang chủ');
  });
});
