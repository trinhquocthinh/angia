import { expect, it } from 'vitest';
import { blockInspectShortcuts } from './blockInspectShortcuts';

function keyEvent(key: string, modifiers: Record<string, boolean> = {}) {
  const event = new Event('keydown', { cancelable: true });
  Object.assign(event, { key, ...modifiers });
  return event;
}

it('chỉ chặn F12, phím Inspect và chuột phải khi bật Production; có thể tháo listener', () => {
  const target = new EventTarget();
  const remove = blockInspectShortcuts(true, target);
  for (const event of [
    keyEvent('F12'),
    keyEvent('I', { ctrlKey: true, shiftKey: true }),
    keyEvent('j', { ctrlKey: true, shiftKey: true }),
    keyEvent('c', { ctrlKey: true, shiftKey: true }),
    keyEvent('i', { metaKey: true, altKey: true }),
    keyEvent('j', { metaKey: true, altKey: true }),
    keyEvent('c', { metaKey: true, altKey: true }),
    new Event('contextmenu', { cancelable: true }),
  ]) {
    target.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  }
  const copy = keyEvent('c', { ctrlKey: true });
  target.dispatchEvent(copy);
  expect(copy.defaultPrevented).toBe(false);
  remove();
  const after = keyEvent('F12');
  target.dispatchEvent(after);
  expect(after.defaultPrevented).toBe(false);
});

it('dev và SIT giữ nguyên phím tắt cùng menu chuột phải', () => {
  const target = new EventTarget();
  blockInspectShortcuts(false, target);
  const event = keyEvent('F12');
  target.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(false);
});
