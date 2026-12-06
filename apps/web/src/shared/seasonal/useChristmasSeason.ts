import { useState } from 'react';
import { isChristmasSeason } from './isChristmasSeason';

const OVERRIDE_KEY = 'angen.season';

// QA: ?season=noel|off được nhớ trong phiên (sessionStorage) để giữ khi chuyển trang.
function readOverride(): string | null {
  const fromQuery = new URLSearchParams(window.location.search).get('season');
  try {
    if (fromQuery === 'noel' || fromQuery === 'off') window.sessionStorage?.setItem(OVERRIDE_KEY, fromQuery);
    return fromQuery ?? window.sessionStorage?.getItem(OVERRIDE_KEY) ?? null;
  } catch {
    return fromQuery;
  }
}

function resolveChristmasSeason(): boolean {
  if (typeof window !== 'undefined') {
    const override = readOverride();
    if (override === 'noel') return true;
    if (override === 'off') return false;
  }
  return isChristmasSeason(new Date());
}

/** Trả trạng thái mùa Noel một lần khi gắn component, hỗ trợ ?season=noel hoặc ?season=off để QA. */
export function useChristmasSeason(): boolean {
  const [active] = useState<boolean>(resolveChristmasSeason);
  return active;
}
