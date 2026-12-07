const outside = (dialog: HTMLDialogElement, event: MouseEvent) => {
  const box = dialog.getBoundingClientRect();
  return (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  );
};

const isOpenDialog = (target: EventTarget | null): target is HTMLDialogElement =>
  (target as Partial<HTMLDialogElement> | null)?.localName === 'dialog' && (target as HTMLDialogElement).open;

const backdropOf = (event: Event) =>
  isOpenDialog(event.target) && outside(event.target, event as MouseEvent) ? event.target : null;

// Bấm nền mờ của mọi popup/bottom sheet = Escape: phát `cancel` để chính popup quyết định đóng (kể cả chặn khi đang xử lý).
// Chỉ tính khi cả lúc nhấn và lúc thả đều ở nền, để kéo chọn chữ từ trong ra ngoài không làm mất popup.
export function closeDialogOnBackdrop(
  target: Pick<Document, 'addEventListener' | 'removeEventListener'>,
): () => void {
  let pressed: HTMLDialogElement | null = null;
  const down = (event: Event) => {
    pressed = backdropOf(event);
  };
  const click = (event: Event) => {
    const dialog = backdropOf(event);
    if (dialog && dialog === pressed) dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    pressed = null;
  };
  target.addEventListener('pointerdown', down);
  target.addEventListener('click', click);
  return () => {
    target.removeEventListener('pointerdown', down);
    target.removeEventListener('click', click);
  };
}
