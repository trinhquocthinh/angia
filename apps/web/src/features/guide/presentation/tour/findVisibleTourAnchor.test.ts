import { describe, expect, it } from 'vitest';
import type { TourAnchor } from '../../domain/tourSteps';
import { findVisibleTourAnchor } from './findVisibleTourAnchor';

function makeElement(id: string, visible: boolean): Element {
  return {
    id,
    getClientRects: () => (visible ? [{ width: 100, height: 48 }] : []),
  } as unknown as Element;
}

function makeRoot(map: Record<string, Element[]>): ParentNode {
  return {
    querySelectorAll: (selector: string) => map[selector] ?? [],
  } as unknown as ParentNode;
}

describe('findVisibleTourAnchor', () => {
  it('TC-863: ánh xạ đủ 8 neo sang selector DOM thực mà không cần data-tour', () => {
    const cases: Array<[Exclude<TourAnchor, null>, string]> = [
      ['today-workspace', '.today-shell'],
      ['profiles-create', 'a[href="/profiles/new"]'],
      ['profile-directory', 'nav[aria-label="Mục lục sức khỏe"]'],
      ['documents-upload', 'a[href="/upload"]'],
      ['household-invite', 'a[href="/family/invite"]'],
      ['nav-account', 'button[aria-label="Tài khoản"]'],
      ['self-profile-tabs', 'nav[aria-label="Các mục hồ sơ của tôi"]'],
      ['nav-notifications', 'a[href="/notifications"]'],
    ];
    for (const [anchor, selector] of cases) {
      const target = makeElement(anchor, true);
      expect(findVisibleTourAnchor(anchor, undefined, makeRoot({ [selector]: [target] }))).toBe(target);
    }
  });

  it('TC-863: bỏ qua phần tử bị ẩn và ưu tiên đúng thứ tự selector phân tách bằng dấu phẩy', () => {
    const hiddenBell = makeElement('hidden-bell', false);
    const visibleBell = makeElement('visible-bell', true);
    const visibleAccount = makeElement('visible-account', true);
    const root = makeRoot({
      'a[href="/notifications"]': [hiddenBell, visibleBell],
      'button[aria-label="Tài khoản"]': [visibleAccount],
    });

    expect(findVisibleTourAnchor('nav-notifications', undefined, root)).toBe(visibleBell);
    expect(
      findVisibleTourAnchor(
        'nav-notifications',
        undefined,
        makeRoot({
          'a[href="/notifications"]': [hiddenBell],
          'button[aria-label="Tài khoản"]': [visibleAccount],
        }),
      ),
    ).toBe(visibleAccount);
  });

  it('TC-863: tôn trọng selectorOverride và trả null khi anchor là null hoặc không tìm thấy', () => {
    const directory = makeElement('dir', true);
    const homeShell = makeElement('home-shell', true);
    const root = makeRoot({
      'nav[aria-label="Mục lục sức khỏe"]': [directory],
      '.profile-home-shell': [homeShell],
    });

    expect(findVisibleTourAnchor(null, undefined, root)).toBeNull();
    expect(findVisibleTourAnchor('profile-directory', 'nav[aria-label="Mục lục sức khỏe"]', root)).toBe(
      directory,
    );
    expect(
      findVisibleTourAnchor(
        'profile-directory',
        'nav[aria-label="Mục lục sức khỏe"]',
        makeRoot({ '.profile-home-shell': [homeShell] }),
      ),
    ).toBeNull();
  });
});
