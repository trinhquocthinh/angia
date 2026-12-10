import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { useUploadQueue } from '../../application/useUploadQueue';
import { UploadQueuePanel } from './UploadQueuePanel';

type ElementNode = React.ReactElement<Record<string, unknown>>;

function findChild(root: unknown, predicate: (node: ElementNode) => boolean): ElementNode | null {
  if (Array.isArray(root)) {
    for (const item of root) {
      const found = findChild(item, predicate);
      if (found) return found;
    }
    return null;
  }
  if (!React.isValidElement(root)) return null;
  const node = root as ElementNode;
  if (predicate(node)) return node;
  return findChild(node.props.children, predicate);
}

vi.mock('react', async (original) => ({
  ...(await original<typeof React>()),
  useState: (initial: unknown) => [initial, vi.fn()],
}));

function buildQueue(addResult: unknown, total = 0) {
  return {
    items: [],
    summary: {
      needsRedaction: total,
      ready: 0,
      aiReady: 0,
      total,
      done: 0,
      active: 0,
      failed: 0,
      rejected: 0,
      firstDocumentId: null,
    },
    add: vi.fn(() => addResult),
    redact: vi.fn(),
    submit: vi.fn(),
    remove: vi.fn(),
    scan: vi.fn(),
    unscan: vi.fn(),
    dispatch: vi.fn(),
  } as unknown as ReturnType<typeof useUploadQueue>;
}

describe('KH-2 §3 — tự mở Studio cho ảnh đầu tiên vừa chọn', () => {
  it('chọn ảnh hợp lệ từ vùng kéo thả mở Studio ngay cho firstEditableId', () => {
    const queue = buildQueue({ ok: true, firstEditableId: 'img-1' }, 0);
    const onRedact = vi.fn();
    const tree = UploadQueuePanel({
      queue,
      usage: null,
      blocked: null,
      profileChosen: true,
      onSubmit: vi.fn(),
      onRedact,
    });
    const dropZone = findChild(tree, (node) => typeof node.props.onFiles === 'function');
    expect(dropZone).not.toBeNull();
    (dropZone!.props.onFiles as (files: File[]) => void)([new File(['a'], 'a.png', { type: 'image/png' })]);
    expect(onRedact).toHaveBeenCalledExactlyOnceWith('img-1');
  });

  it('chọn ảnh bị loại hết hoặc quá 10 ảnh thì không mở Studio', () => {
    const rejectedQueue = buildQueue({ ok: true, firstEditableId: null }, 0);
    const onRedact = vi.fn();
    const tree = UploadQueuePanel({
      queue: rejectedQueue,
      usage: null,
      blocked: null,
      profileChosen: true,
      onSubmit: vi.fn(),
      onRedact,
    });
    const dropZone = findChild(tree, (node) => typeof node.props.onFiles === 'function');
    (dropZone!.props.onFiles as (files: File[]) => void)([new File(['a'], 'a.txt', { type: 'text/plain' })]);
    expect(onRedact).not.toHaveBeenCalled();

    const tooManyQueue = buildQueue({ ok: false, reason: 'too_many' }, 0);
    const tree2 = UploadQueuePanel({
      queue: tooManyQueue,
      usage: null,
      blocked: null,
      profileChosen: true,
      onSubmit: vi.fn(),
      onRedact,
    });
    const dropZone2 = findChild(tree2, (node) => typeof node.props.onFiles === 'function');
    (dropZone2!.props.onFiles as (files: File[]) => void)([new File(['a'], 'a.png', { type: 'image/png' })]);
    expect(onRedact).not.toHaveBeenCalled();
  });
});
