'use client';

import { useCallback, useSyncExternalStore } from 'react';

const RIGHT_PANEL_STORAGE_KEY = 'arctune:v1:right-panel';
const DEFAULT_RIGHT_PANEL_OPEN = true;
const DESKTOP_MEDIA_QUERY = '(min-width: 1280px)';

let cachedPanelRaw: string | null | undefined;
let cachedPanelOpen: boolean = DEFAULT_RIGHT_PANEL_OPEN;
const panelListeners = new Set<() => void>();

function parseRightPanelOpen(raw: string | null): boolean {
  return raw !== 'collapsed';
}

function getRightPanelSnapshot(): boolean {
  if (typeof window === 'undefined') return DEFAULT_RIGHT_PANEL_OPEN;
  try {
    const raw = window.localStorage.getItem(RIGHT_PANEL_STORAGE_KEY);
    if (raw !== cachedPanelRaw) {
      cachedPanelRaw = raw;
      cachedPanelOpen = parseRightPanelOpen(raw);
    }
    return cachedPanelOpen;
  } catch {
    return DEFAULT_RIGHT_PANEL_OPEN;
  }
}

function getRightPanelServerSnapshot(): boolean {
  return DEFAULT_RIGHT_PANEL_OPEN;
}

function subscribeRightPanel(listener: () => void): () => void {
  panelListeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === RIGHT_PANEL_STORAGE_KEY || event.key === null) {
      cachedPanelRaw = undefined;
      listener();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    panelListeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
}

function writeRightPanelOpen(open: boolean): void {
  const serialized = open ? 'open' : 'collapsed';
  cachedPanelRaw = serialized;
  cachedPanelOpen = open;
  try {
    window.localStorage.setItem(RIGHT_PANEL_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage write failures in restricted browsing modes.
  }
  for (const listener of panelListeners) {
    listener();
  }
}

/** Sync and persist right Now Playing sidebar visibility independently from audio playback state. */
export function useRightPanelPreference() {
  const isOpen = useSyncExternalStore(
    subscribeRightPanel,
    getRightPanelSnapshot,
    getRightPanelServerSnapshot,
  );

  const setOpen = useCallback((next: boolean) => {
    writeRightPanelOpen(next);
  }, []);

  const toggle = useCallback(() => {
    writeRightPanelOpen(!getRightPanelSnapshot());
  }, []);

  return { isOpen, setOpen, toggle };
}

function getDesktopViewportSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function getDesktopViewportServerSnapshot(): boolean {
  return true;
}

function subscribeDesktopViewport(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
  mql.addEventListener('change', listener);
  return () => mql.removeEventListener('change', listener);
}

/** Subscribe to desktop (>=1280px) viewport match for docked vs overlay panel control. */
export function useIsDesktopViewport(): boolean {
  return useSyncExternalStore(
    subscribeDesktopViewport,
    getDesktopViewportSnapshot,
    getDesktopViewportServerSnapshot,
  );
}
