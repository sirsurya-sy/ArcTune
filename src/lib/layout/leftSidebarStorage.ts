'use client';

import { useSyncExternalStore } from 'react';

const LEFT_SIDEBAR_WIDTH_KEY = 'arctune:left-sidebar-width:v1';

export const LEFT_SIDEBAR_MINI_WIDTH = 76;
export const LEFT_SIDEBAR_EXPANDED_DEFAULT_WIDTH = 240;
export const LEFT_SIDEBAR_DEFAULT_WIDTH = LEFT_SIDEBAR_MINI_WIDTH;
export const LEFT_SIDEBAR_MIN_EXPANDED_WIDTH = 176;
export const LEFT_SIDEBAR_MAX_WIDTH = 300;
export const LEFT_SIDEBAR_MINI_THRESHOLD = 140;

const widthListeners = new Set<() => void>();

function emitWidthChange(): void {
  for (const listener of widthListeners) {
    listener();
  }
}

/** Clamp drag width so the left sidebar can shrink into icon-only mini mode but never vanish. */
export function clampSidebarWidth(rawWidth: number): number {
  if (!Number.isFinite(rawWidth)) return LEFT_SIDEBAR_DEFAULT_WIDTH;
  return Math.min(LEFT_SIDEBAR_MAX_WIDTH, Math.max(LEFT_SIDEBAR_MINI_WIDTH, Math.round(rawWidth)));
}

/** Snap below the mini threshold to clean icon-only width, or clamp safely inside expanded range. */
export function resolveSidebarSnapWidth(rawWidth: number): number {
  const clamped = clampSidebarWidth(rawWidth);
  if (clamped <= LEFT_SIDEBAR_MINI_THRESHOLD) {
    return LEFT_SIDEBAR_MINI_WIDTH;
  }
  return Math.max(LEFT_SIDEBAR_MIN_EXPANDED_WIDTH, clamped);
}

/** True when the sidebar width enters icon-only Mini Sidebar layout. */
export function isMiniSidebarWidth(width: number): boolean {
  return width <= LEFT_SIDEBAR_MINI_THRESHOLD;
}

export function loadSidebarWidth(): number {
  if (typeof window === 'undefined') return LEFT_SIDEBAR_DEFAULT_WIDTH;
  try {
    const raw = window.localStorage.getItem(LEFT_SIDEBAR_WIDTH_KEY);
    if (!raw) return LEFT_SIDEBAR_DEFAULT_WIDTH;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return LEFT_SIDEBAR_DEFAULT_WIDTH;
    return resolveSidebarSnapWidth(parsed);
  } catch {
    return LEFT_SIDEBAR_DEFAULT_WIDTH;
  }
}

export function saveSidebarWidth(width: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LEFT_SIDEBAR_WIDTH_KEY, String(resolveSidebarSnapWidth(width)));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
  emitWidthChange();
}

function subscribeSidebarWidth(listener: () => void): () => void {
  widthListeners.add(listener);
  if (typeof window !== 'undefined') {
    const onStorage = (event: StorageEvent) => {
      if (event.key === LEFT_SIDEBAR_WIDTH_KEY) listener();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      widthListeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  }
  return () => {
    widthListeners.delete(listener);
  };
}

function getServerSidebarWidth(): number {
  return LEFT_SIDEBAR_DEFAULT_WIDTH;
}

/** Reactive subscription to persisted left sidebar width without effect-driven state flicker. */
export function useLeftSidebarWidth(): number {
  return useSyncExternalStore(subscribeSidebarWidth, loadSidebarWidth, getServerSidebarWidth);
}
