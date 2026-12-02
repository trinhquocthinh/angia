// Chỉ cản thao tác thông thường; quyền truy cập dữ liệu luôn do API kiểm soát.
export function blockInspectShortcuts(enabled: boolean, target: EventTarget = document): () => void {
  if (!enabled) return () => {};
  const keydown = (event: Event) => {
    const key = event as KeyboardEvent;
    const inspect = ['i', 'j', 'c'].includes(key.key.toLowerCase());
    if (key.key === 'F12' || (inspect && ((key.ctrlKey && key.shiftKey) || (key.metaKey && key.altKey)))) {
      event.preventDefault();
    }
  };
  const contextmenu = (event: Event) => event.preventDefault();
  const options = { capture: true };
  target.addEventListener('keydown', keydown, options);
  target.addEventListener('contextmenu', contextmenu, options);
  return () => {
    target.removeEventListener('keydown', keydown, options);
    target.removeEventListener('contextmenu', contextmenu, options);
  };
}
