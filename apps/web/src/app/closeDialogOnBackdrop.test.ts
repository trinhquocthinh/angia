import { expect, it, vi } from 'vitest';
import { closeDialogOnBackdrop } from './closeDialogOnBackdrop';

// Giả lập dialog đang mở có khung 100–300px; không cần DOM thật.
function openDialog() {
  const dialog = Object.assign(new EventTarget(), {
    localName: 'dialog',
    open: true,
    getBoundingClientRect: () => ({ left: 100, right: 300, top: 100, bottom: 300 }),
  });
  const onCancel = vi.fn();
  dialog.addEventListener('cancel', onCancel);
  return { dialog, onCancel };
}

function mouse(type: string, target: EventTarget, x: number, y: number) {
  const event = Object.assign(new Event(type), { clientX: x, clientY: y });
  Object.defineProperty(event, 'target', { value: target });
  return event;
}

function setup() {
  const root = new EventTarget();
  const remove = closeDialogOnBackdrop(root as Document);
  return { root, remove };
}

it('bấm nền mờ ngoài khung popup phát sự kiện hủy để popup tự đóng', () => {
  const { root, remove } = setup();
  const { dialog, onCancel } = openDialog();
  root.dispatchEvent(mouse('pointerdown', dialog, 20, 20));
  root.dispatchEvent(mouse('click', dialog, 20, 20));
  expect(onCancel).toHaveBeenCalledOnce();
  remove();
});

it('bấm trong khung, kéo chọn chữ từ trong ra ngoài, hoặc đã tháo listener thì không đóng', () => {
  const { root, remove } = setup();
  const { dialog, onCancel } = openDialog();
  root.dispatchEvent(mouse('pointerdown', dialog, 150, 150));
  root.dispatchEvent(mouse('click', dialog, 150, 150));
  root.dispatchEvent(mouse('pointerdown', dialog, 150, 150));
  root.dispatchEvent(mouse('click', dialog, 20, 20));
  remove();
  root.dispatchEvent(mouse('pointerdown', dialog, 20, 20));
  root.dispatchEvent(mouse('click', dialog, 20, 20));
  expect(onCancel).not.toHaveBeenCalled();
});
