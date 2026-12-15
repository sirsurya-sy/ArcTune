'use client';

import { useEffect } from 'react';
import { installContentProtection } from '@/lib/security/contentProtection';

/**
 * Mounts the single global capture-phase content protection layer across all routes,
 * portals, dynamically loaded sections, and SPA navigation transitions.
 */
export function ContentProtectionController() {
  useEffect(() => {
    return installContentProtection(document);
  }, []);

  return null;
}
