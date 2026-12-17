/**
 * Runtime URL helpers for Web (relative `/api/...`) and Tauri Desktop builds
 * (pointing `/api/...` requests at a hosted backend via `NEXT_PUBLIC_API_BASE_URL`).
 */

export function getApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_DESKTOP_PROXY === '1') {
    return '';
  }
  const raw = process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ?? '';
  return raw.replace(/\/+$/, '');
}

/** Build an API request URL that works on both same-origin web and desktop builds. */
export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl();
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

/** Resolve the public origin used when generating shareable playlist URLs. */
export function getShareBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SHARE_BASE_URL?.trim() ?? '';
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin;
  }
  return '';
}

/** Return a safe HTTP(S) origin for YouTube IFrame `playerVars.origin`, omitting custom desktop hosts. */
export function getYouTubePlayerOrigin(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const { protocol, hostname, origin } = window.location;
  if ((protocol !== 'http:' && protocol !== 'https:') || !origin) {
    return undefined;
  }
  if (hostname === 'tauri.localhost' || hostname.endsWith('.tauri.localhost')) {
    return undefined;
  }
  return origin;
}
