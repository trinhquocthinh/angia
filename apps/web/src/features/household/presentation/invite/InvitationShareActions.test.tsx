import { createRef, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IssuedInvitation } from '../../application/invitationPorts';
import { InvitationInactiveActions } from './InvitationInactiveActions';
import { InvitationShareActions } from './InvitationShareActions';

const copy = vi.fn(async () => undefined);
const share = vi.fn(async () => undefined);
let canShare = true;

vi.mock('../../application/useInvitationSharing', () => ({
  useInvitationSharing: () => ({
    canShare,
    message: '',
    sequence: 0,
    manual: null,
    copy,
    share,
  }),
}));

const invitation: IssuedInvitation = {
  invitationId: '11111111-1111-4111-8111-111111111111',
  code: 'AB12-CD34',
  link: 'https://angen.vn/invite#token',
  expiresAt: '2099-01-01T00:00:00.000Z',
  role: 'member',
};

function findFirstButton(node: ReactNode): ReactElement<{ onClick?: () => void }> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findFirstButton(child);
      if (found) return found;
    }
    return null;
  }
  if (!isValidElement<{ onClick?: () => void; children?: ReactNode }>(node)) return null;
  if (typeof node.props.onClick === 'function') return node;
  return findFirstButton(node.props.children);
}

beforeEach(() => {
  canShare = true;
  copy.mockClear();
  share.mockClear();
});

describe('TC-773 — nhãn chia sẻ lời mời trung tính (SPEC-065, Design §11.6)', () => {
  it('canShare=true hiển thị "Chia sẻ lời mời" và gợi ý trung tính, không nhắc Zalo', () => {
    const html = renderToStaticMarkup(<InvitationShareActions invitation={invitation} disabled={false} />);
    expect(html).toContain('Chia sẻ lời mời');
    expect(html).toContain('Chọn ứng dụng nhắn tin trong danh sách chia sẻ.');
    expect(html).not.toContain('Zalo');
  });

  it('canShare=false hiển thị "Sao chép lời mời", gợi ý và thông báo sao chép trung tính', () => {
    canShare = false;
    const html = renderToStaticMarkup(<InvitationShareActions invitation={invitation} disabled={false} />);
    expect(html).toContain('Sao chép lời mời');
    expect(html).toContain('Dán lời mời vào ứng dụng nhắn tin để gửi cho người thân.');
    expect(html).not.toContain('Zalo');

    const tree = InvitationShareActions({ invitation, disabled: false });
    findFirstButton(tree)?.props.onClick?.();
    expect(copy).toHaveBeenCalledWith(
      expect.stringContaining(invitation.code),
      'Đã sao chép lời mời. Dán vào ứng dụng nhắn tin để gửi cho người thân.',
    );
  });

  it('InvitationInactiveActions hiển thị nhãn "Chia sẻ lời mời" khi lời mời hết hạn, không nhắc Zalo', () => {
    const html = renderToStaticMarkup(
      <InvitationInactiveActions newButtonRef={createRef()} pending={false} onNew={() => undefined} />,
    );
    expect(html).toContain('Chia sẻ lời mời');
    expect(html).not.toContain('Zalo');
  });
});
