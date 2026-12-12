'use client';

import { createContext, useContext } from 'react';

interface ShellLayoutContextValue {
  isRightPanelOpen: boolean;
}

export const ShellLayoutContext = createContext<ShellLayoutContextValue | null>(null);

/** Read active desktop right-panel layout state when rendered inside AppShell. */
export function useOptionalShellLayout(): ShellLayoutContextValue | null {
  return useContext(ShellLayoutContext);
}
