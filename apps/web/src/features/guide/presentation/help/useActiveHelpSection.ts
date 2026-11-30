import { useCallback, useEffect, useRef, useState } from 'react';
import type { GuideSection } from '../../domain/guideTypes';
import type { TourRole } from '../../domain/tourRole';
import { pickActiveSectionId } from './pickActiveSectionId';

const CLICK_LOCK_MS = 450;

function readActiveId(sections: readonly GuideSection[]): string {
  const tops = sections.flatMap(({ id }) => {
    const top = document.getElementById(id)?.getBoundingClientRect().top;
    return top === undefined ? [] : [{ id, top }];
  });
  return pickActiveSectionId(tops, {
    viewportHeight: window.innerHeight,
    scrollY: window.scrollY,
    scrollHeight: document.documentElement.scrollHeight,
  });
}

export function useActiveHelpSection(sections: readonly GuideSection[], role: TourRole, viewport: string) {
  const fallbackId = sections[0]?.id ?? '';
  const [selection, setSelection] = useState({ role, id: fallbackId });
  const lockUntilRef = useRef(0);
  const hasCurrent = selection.role === role && sections.some((s) => s.id === selection.id);
  const activeId = hasCurrent ? selection.id : fallbackId;

  const selectSection = useCallback(
    (id: string) => {
      lockUntilRef.current = Date.now() + CLICK_LOCK_MS;
      setSelection({ role, id });
    },
    [role],
  );
  useEffect(() => {
    let rafId: number | null = null;
    const sync = () => {
      rafId = null;
      if (Date.now() < lockUntilRef.current) return;
      const id = readActiveId(sections);
      if (id) setSelection((prev) => (prev.role === role && prev.id === id ? prev : { role, id }));
    };
    const onScroll = () => {
      if (rafId === null) rafId = window.requestAnimationFrame(sync);
    };
    const unlock = () => {
      lockUntilRef.current = 0;
    };
    lockUntilRef.current = 0;
    onScroll();
    for (const ev of ['scroll', 'resize'] as const) window.addEventListener(ev, onScroll, { passive: true });
    for (const ev of ['wheel', 'touchmove'] as const) window.addEventListener(ev, unlock, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      for (const ev of ['scroll', 'resize'] as const) window.removeEventListener(ev, onScroll);
      for (const ev of ['wheel', 'touchmove'] as const) window.removeEventListener(ev, unlock);
    };
  }, [role, sections, viewport]);
  return { activeId, selectSection };
}
