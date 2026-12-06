import { useLocation, useNavigate } from '@tanstack/react-router';
import { useEffect, useId, useState, type FocusEvent, type KeyboardEvent, type RefObject } from 'react';
import { activeNavigation } from '@src/shared/layout/activeNavigation';
import { navigationItems } from '@src/shared/layout/navigationItems';
import { filterByName } from '@src/shared/utils/text/filterByName';
import type { HealthProfile } from '../../application/ports';

type Refs = {
  containerRef: RefObject<HTMLDivElement | null>;
  inputRef: RefObject<HTMLInputElement | null>;
  skipFocusOpen: RefObject<boolean>;
};

function useOutsidePointerClose(ref: RefObject<HTMLDivElement | null>, open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose();
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [ref, open, onClose]);
}

function handleArrowKey(
  event: KeyboardEvent<HTMLInputElement>,
  filtering: boolean,
  count: number,
  setOpen: (value: boolean) => void,
  setActiveIndex: (updater: (index: number) => number) => void,
) {
  event.preventDefault();
  setOpen(true);
  if (!filtering || count === 0) return;
  const step = event.key === 'ArrowDown' ? 1 : -1;
  setActiveIndex((index) => (index + step + count) % count);
}

function buildHandlers(params: {
  open: boolean;
  filtering: boolean;
  filteredProfiles: HealthProfile[];
  activeIndex: number;
  refs: Refs;
  setOpen: (value: boolean) => void;
  setQuery: (value: string) => void;
  setActiveIndex: (updater: number | ((index: number) => number)) => void;
  selectProfile: (profile: HealthProfile) => void;
}) {
  const { open, filtering, filteredProfiles, activeIndex, refs, setOpen, setQuery, setActiveIndex } = params;
  return {
    onContainerKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'Escape' || !open) return;
      event.preventDefault();
      setOpen(false);
      if (document.activeElement !== refs.inputRef.current) {
        refs.skipFocusOpen.current = true;
        refs.inputRef.current?.focus();
      }
    },
    onInputKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter' && open && filtering && filteredProfiles[activeIndex]) {
        event.preventDefault();
        return params.selectProfile(filteredProfiles[activeIndex]);
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        handleArrowKey(event, filtering, filteredProfiles.length, setOpen, setActiveIndex);
      }
    },
    onInputFocus: () => {
      if (refs.skipFocusOpen.current) return (refs.skipFocusOpen.current = false);
      setOpen(true);
    },
    onInputChange: (value: string) => {
      setQuery(value);
      setActiveIndex(0);
      setOpen(true);
    },
    onContainerBlur: (event: FocusEvent<HTMLDivElement>) => {
      if (!refs.containerRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
    },
    onToggleCue: () => {
      if (open) return setOpen(false);
      setOpen(true);
      refs.inputRef.current?.focus();
    },
  };
}

export function useDesktopQuickSearch(profiles: HealthProfile[], showToday: boolean, refs: Refs) {
  const navigate = useNavigate();
  const location = useLocation();
  const panelId = useId();
  const listId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const items = navigationItems(false, { showToday });
  const activeId = activeNavigation(location.pathname, location.search?.view, { showToday });
  const filtering = query.trim().length > 0;
  const filteredProfiles = filtering ? filterByName(profiles, query, (profile) => profile.displayName) : [];
  useOutsidePointerClose(refs.containerRef, open, () => setOpen(false));
  const closePanel = () => {
    setQuery('');
    setOpen(false);
    setActiveIndex(0);
  };
  const selectProfile = (profile: HealthProfile) => {
    closePanel();
    void navigate({ to: '/profiles/$profileId', params: { profileId: profile.id } });
  };
  const handlers = buildHandlers({
    open,
    filtering,
    filteredProfiles,
    activeIndex,
    refs,
    setOpen,
    setQuery,
    setActiveIndex,
    selectProfile,
  });
  const activeOption =
    open && filtering && filteredProfiles.length > 0 ? `${listId}-${activeIndex}` : undefined;
  return {
    panelId,
    listId,
    query,
    open,
    setOpen,
    activeOption,
    items,
    filtering,
    panelProps: {
      panelId,
      listId,
      items,
      activeId,
      profiles: filtering ? filteredProfiles : profiles,
      totalProfiles: profiles.length,
      filtering,
      activeIndex,
      onSelectProfile: selectProfile,
      onClose: closePanel,
    },
    ...handlers,
  };
}
