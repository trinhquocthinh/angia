import { useEffect, useRef } from 'react';

/** Đưa phần tử về đầu màn hình khi mở hoặc khi khóa bước thay đổi (tôn trọng giảm chuyển động). */
export function useScrollIntoViewOnMount<T extends HTMLElement>(trigger?: string | number) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof node.scrollIntoView !== 'function') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    node.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  }, [trigger]);
  return ref;
}
