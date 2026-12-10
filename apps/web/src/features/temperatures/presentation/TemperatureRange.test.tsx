import * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TemperatureRange } from './TemperatureRange';

type ElementNode = React.ReactElement<Record<string, unknown>>;

const hookState = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0 }));

vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof React>()),
  useId: () => 'temp-range',
  useState: <T,>(initial: T | (() => T)) => {
    const index = hookState.cursor++;
    if (!(index in hookState.slots)) {
      hookState.slots[index] = typeof initial === 'function' ? (initial as () => T)() : initial;
    }
    const setState = (next: T | ((prev: T) => T)) => {
      const current = hookState.slots[index] as T;
      hookState.slots[index] = typeof next === 'function' ? (next as (prev: T) => T)(current) : next;
    };
    return [hookState.slots[index] as T, setState] as const;
  },
}));

function renderTree(props: React.ComponentProps<typeof TemperatureRange>): ElementNode {
  hookState.cursor = 0;
  return TemperatureRange(props) as ElementNode;
}

function classTokens(node: ElementNode | null): string[] {
  const raw = node?.props.className;
  return typeof raw === 'string' ? raw.trim().split(/\s+/).filter(Boolean) : [];
}

function childElements(children: unknown): ElementNode[] {
  if (Array.isArray(children)) return children.flatMap(childElements);
  return React.isValidElement(children) ? [children as ElementNode] : [];
}

function findWithParent(
  root: ElementNode,
  predicate: (node: ElementNode) => boolean,
  parent: ElementNode | null = null,
): { node: ElementNode; parent: ElementNode | null } | null {
  if (predicate(root)) return { node: root, parent };
  for (const child of childElements(root.props.children)) {
    const found = findWithParent(child, predicate, root);
    if (found) return found;
  }
  return null;
}

function submitForm(tree: ElementNode) {
  const preventDefault = vi.fn();
  (tree.props.onSubmit as (event: { preventDefault: () => void }) => void)({ preventDefault });
  return preventDefault;
}

function changeInput(tree: ElementNode, id: string, value: string) {
  const match = findWithParent(tree, (node) => node.type === 'input' && node.props.id === id);
  expect(match).not.toBeNull();
  (match!.node.props.onChange as (event: { target: { value: string } }) => void)({
    target: { value },
  });
}

beforeEach(() => {
  hookState.slots = [];
  hookState.cursor = 0;
});

describe('Tương tác và bố cục bộ lọc ngày nhiệt độ', () => {
  it('TC-502: lỗi khoảng ngày nằm ngoài hàng lg:flex-row để không ép co hai ô chọn ngày', () => {
    const onChange = vi.fn();
    const baseProps = {
      initial: { from: '2026-11-01', to: '2026-11-04' },
      pending: false,
      onChange,
    };

    const initialTree = renderTree(baseProps);
    changeInput(initialTree, 'temp-range-from', '2026-11-10');
    const updatedTree = renderTree(baseProps);
    const preventDefault = submitForm(updatedTree);

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();

    const errorTree = renderTree(baseProps);
    const alert = findWithParent(errorTree, (node) => node.type === 'p' && node.props.role === 'alert');
    const fieldset = findWithParent(errorTree, (node) => node.type === 'fieldset');
    const submitButton = findWithParent(
      errorTree,
      (node) => node.type === 'button' && node.props.type === 'submit',
    );

    expect(alert).not.toBeNull();
    expect(alert!.node.props.children).toBe('Chọn khoảng ngày hợp lệ, tối đa 366 ngày.');
    expect(alert!.parent).toBe(errorTree);
    expect(classTokens(errorTree)).toContain('flex-col');
    expect(classTokens(errorTree)).not.toContain('md:flex-row');
    expect(classTokens(errorTree)).not.toContain('lg:flex-row');
    expect(classTokens(alert!.node)).not.toContain('md:basis-full');
    expect(classTokens(alert!.node)).not.toContain('md:order-last');

    expect(fieldset?.parent).not.toBeNull();
    expect(fieldset!.parent).toBe(submitButton?.parent);
    expect(fieldset!.parent).not.toBe(errorTree);
    expect(classTokens(fieldset!.parent)).toEqual(expect.arrayContaining(['lg:flex-row', 'lg:items-end']));
    expect(classTokens(fieldset!.parent)).not.toContain('md:flex-row');
    expect(findWithParent(fieldset!.parent!, (node) => node.props.role === 'alert')).toBeNull();
  });

  it('TC-502: hiện lỗi khi quá 366 ngày, xóa lỗi khi hợp lệ và không gửi lúc pending', () => {
    const onChange = vi.fn();
    const baseProps = {
      initial: { from: '2025-01-01', to: '2026-01-02' },
      pending: false,
      onChange,
    };

    submitForm(renderTree(baseProps));
    expect(onChange).not.toHaveBeenCalled();
    expect(findWithParent(renderTree(baseProps), (node) => node.props.role === 'alert')).not.toBeNull();

    changeInput(renderTree(baseProps), 'temp-range-to', '2025-12-31');
    submitForm(renderTree(baseProps));
    expect(onChange).toHaveBeenCalledWith({ from: '2025-01-01', to: '2025-12-31' });
    expect(findWithParent(renderTree(baseProps), (node) => node.props.role === 'alert')).toBeNull();

    onChange.mockClear();
    submitForm(renderTree({ ...baseProps, pending: true }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
