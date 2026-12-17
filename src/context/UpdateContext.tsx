'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { buildApiUrl } from '@/lib/api/config';
import {
  CURRENT_APP_VERSION,
  GITHUB_RELEASES_URL,
  isNewerVersion,
  validateGitHubReleaseManifest,
  validateUpdateManifest,
  type UpdateManifest,
} from '@/lib/update/versionManifest';

export type UpdateStatus = 'idle' | 'checking' | 'latest' | 'available' | 'error';
export type UpdateCheckSource = 'startup' | 'interval' | 'visibility' | 'manual';
export type AppRuntimeKind = 'web' | 'desktop';

export const UPDATE_CHECK_INTERVAL_MS = 7 * 60 * 1000; // 7 minutes (5-10m requirement)
export const UPDATE_BACKGROUND_COOLDOWN_MS = 45 * 1000; // Prevent excessive rechecks on rapid tab switching
const LATER_SUPPRESSION_MS = 7 * 60 * 1000; // Wait until next scheduled cycle before re-nagging after Later
const GITHUB_LATEST_RELEASE_API = 'https://api.github.com/repos/sirsurya-sy/ArcTune/releases/latest';

export interface DesktopRuntimeInfo {
  isDesktop: boolean;
  version?: string;
  platform?: string;
  arch?: string;
  nativeUpdaterEnabled?: boolean;
}

export interface UpdateContextValue {
  currentVersion: string;
  latestVersion: string | null;
  status: UpdateStatus;
  runtimeKind: AppRuntimeKind;
  manifest: UpdateManifest | null;
  lastCheckedAt: string | null;
  errorMessage: string | null;
  applyError: string | null;
  bannerVisible: boolean;
  isChecking: boolean;
  isApplyingUpdate: boolean;
  pendingServiceWorker: boolean;
  checkForUpdates: (source?: UpdateCheckSource) => Promise<void>;
  dismissUpdateBanner: () => void;
  applyUpdate: () => Promise<boolean>;
}

interface UpdateProviderProps {
  children: ReactNode;
  initialCurrentVersion?: string;
  runtimeKindOverride?: AppRuntimeKind;
  checkIntervalMs?: number;
  startupDelayMs?: number;
  onWebReload?: () => void;
}

const UpdateContext = createContext<UpdateContextValue | null>(null);

async function probeDesktopRuntime(): Promise<DesktopRuntimeInfo | null> {
  if (typeof window === 'undefined') return null;
  const host = window.location.hostname;
  const isLocalDesktopHost =
    (host === 'localhost' || host === '127.0.0.1') && window.location.port === '17492';
  const isTauriHost = host === 'tauri.localhost' || host.endsWith('.tauri.localhost');
  if (!isLocalDesktopHost && !isTauriHost) return null;

  try {
    const res = await fetch(`/_desktop/info?_t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return { isDesktop: true };
    const json = (await res.json()) as DesktopRuntimeInfo;
    return {
      isDesktop: Boolean(json?.isDesktop ?? true),
      version: typeof json?.version === 'string' ? json.version : undefined,
      platform: typeof json?.platform === 'string' ? json.platform : undefined,
      arch: typeof json?.arch === 'string' ? json.arch : undefined,
      nativeUpdaterEnabled: Boolean(json?.nativeUpdaterEnabled),
    };
  } catch {
    return isLocalDesktopHost || isTauriHost ? { isDesktop: true } : null;
  }
}

async function activateWaitingServiceWorker(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const waiting = registration?.waiting;
    if (!waiting) return;

    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const timer = window.setTimeout(done, 1500);
      navigator.serviceWorker.addEventListener(
        'controllerchange',
        () => {
          window.clearTimeout(timer);
          done();
        },
        { once: true },
      );
      waiting.postMessage({ type: 'SKIP_WAITING' });
    });
  } catch {
    // Non-fatal: proceed to cache clearing + reload cleanly.
  }
}

async function clearBrowserCacheStorage(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const keys = await window.caches.keys();
    await Promise.all(keys.map((key) => window.caches.delete(key)));
  } catch {
    // Non-fatal when browser blocks CacheStorage in restricted modes.
  }
}

/** Provides centralized optional update detection, Safe Update/Later controls, and Settings integration. */
export function UpdateProvider({
  children,
  initialCurrentVersion,
  runtimeKindOverride,
  checkIntervalMs = UPDATE_CHECK_INTERVAL_MS,
  startupDelayMs = 1500,
  onWebReload,
}: UpdateProviderProps) {
  const [desktopInfo, setDesktopInfo] = useState<DesktopRuntimeInfo | null>(null);
  const currentVersion =
    initialCurrentVersion ?? desktopInfo?.version ?? CURRENT_APP_VERSION;
  const runtimeKind: AppRuntimeKind =
    runtimeKindOverride ?? (desktopInfo?.isDesktop ? 'desktop' : 'web');

  const [status, setStatus] = useState<UpdateStatus>('idle');
  const [manifest, setManifest] = useState<UpdateManifest | null>(null);
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [bannerVisible, setBannerVisible] = useState(false);
  const [isApplyingUpdate, setIsApplyingUpdate] = useState(false);
  const [pendingServiceWorker, setPendingServiceWorker] = useState(false);

  const inFlightRef = useRef(false);
  const lastCheckTimestampRef = useRef(0);
  const dismissedRef = useRef<{ version: string; atMs: number } | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Probe desktop shell metadata once cleanly on mount.
  useEffect(() => {
    if (runtimeKindOverride) return;
    let cancelled = false;
    void probeDesktopRuntime().then((info) => {
      if (!cancelled && info) {
        setDesktopInfo(info);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [runtimeKindOverride]);

  // Watch for a waiting Service Worker without forcing activation while listening.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    let cancelled = false;
    let registrationRef: ServiceWorkerRegistration | null = null;

    const inspectWaiting = (reg: ServiceWorkerRegistration | undefined) => {
      if (!reg || cancelled) return;
      if (reg.waiting && navigator.serviceWorker.controller) {
        setPendingServiceWorker(true);
      }
    };

    const onUpdateFound = () => {
      const installing = registrationRef?.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          setPendingServiceWorker(true);
          setBannerVisible(true);
        }
      });
    };

    void navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (!reg || cancelled) return;
        registrationRef = reg;
        inspectWaiting(reg);
        reg.addEventListener('updatefound', onUpdateFound);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      registrationRef?.removeEventListener('updatefound', onUpdateFound);
    };
  }, []);

  const fetchRemoteManifest = useCallback(
    async (
      activeVersion: string,
      activeRuntime: AppRuntimeKind,
      signal: AbortSignal,
    ): Promise<UpdateManifest | null> => {
      const cacheBust = Date.now();
      const relativeVersionPath = `/api/version?current=${encodeURIComponent(activeVersion)}&_t=${cacheBust}`;
      const apiEndpoint =
        activeRuntime === 'web' ? relativeVersionPath : buildApiUrl(relativeVersionPath);

      let resolved: UpdateManifest | null = null;

      try {
        const res = await fetch(apiEndpoint, {
          method: 'GET',
          cache: 'no-store',
          headers: {
            Accept: 'application/json',
            'Cache-Control': 'no-cache',
          },
          signal,
        });
        if (res.ok) {
          const json: unknown = await res.json();
          resolved = validateUpdateManifest(json, activeVersion);
        }
      } catch (err) {
        if (signal.aborted) throw err;
      }

      // Desktop runtime can also inspect GitHub Releases when backend fails or a newer installer tag exists.
      if (activeRuntime === 'desktop' && (!resolved || !resolved.updateAvailable)) {
        try {
          const ghRes = await fetch(GITHUB_LATEST_RELEASE_API, {
            method: 'GET',
            cache: 'no-store',
            headers: { Accept: 'application/vnd.github+json' },
            signal,
          });
          if (ghRes.ok) {
            const ghJson: unknown = await ghRes.json();
            const ghManifest = validateGitHubReleaseManifest(ghJson, activeVersion);
            if (ghManifest && (!resolved || isNewerVersion(ghManifest.latestVersion, resolved.latestVersion))) {
              resolved = ghManifest;
            }
          }
        } catch {
          // Non-fatal fallback; preserve primary server result if any.
        }
      }

      // Final web fallback to static no-store `/version.json` if API route is unavailable.
      if (!resolved && activeRuntime === 'web') {
        try {
          const staticRes = await fetch(`/version.json?_t=${cacheBust}`, {
            method: 'GET',
            cache: 'no-store',
            signal,
          });
          if (staticRes.ok) {
            const staticJson: unknown = await staticRes.json();
            resolved = validateUpdateManifest(staticJson, activeVersion);
          }
        } catch {
          // Ignore and surface check error cleanly below.
        }
      }

      return resolved;
    },
    [],
  );

  const checkForUpdates = useCallback(
    async (source: UpdateCheckSource = 'manual') => {
      if (typeof window === 'undefined' || inFlightRef.current) return;

      const now = Date.now();
      if (
        (source === 'visibility' || source === 'interval') &&
        lastCheckTimestampRef.current > 0 &&
        now - lastCheckTimestampRef.current < UPDATE_BACKGROUND_COOLDOWN_MS
      ) {
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (mountedRef.current) {
          setStatus('error');
          setErrorMessage('offline');
          setLastCheckedAt(new Date().toISOString());
        }
        return;
      }

      inFlightRef.current = true;
      lastCheckTimestampRef.current = now;
      if (mountedRef.current) {
        setStatus('checking');
        setErrorMessage(null);
      }

      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 8000);

      try {
        const nextManifest = await fetchRemoteManifest(currentVersion, runtimeKind, controller.signal);
        if (!mountedRef.current) return;

        const checkedIso = new Date().toISOString();
        setLastCheckedAt(checkedIso);

        if (!nextManifest) {
          setStatus('error');
          setErrorMessage('invalid_manifest');
          return;
        }

        setManifest(nextManifest);
        setLatestVersion(nextManifest.latestVersion);

        if (nextManifest.updateAvailable || pendingServiceWorker) {
          setStatus('available');
          const dismissed = dismissedRef.current;
          const suppressed =
            source !== 'manual' &&
            dismissed !== null &&
            dismissed.version === nextManifest.latestVersion &&
            Date.now() - dismissed.atMs < LATER_SUPPRESSION_MS;

          if (!suppressed) {
            setBannerVisible(true);
          }
        } else {
          setStatus('latest');
          setBannerVisible(false);
        }
      } catch {
        if (!mountedRef.current) return;
        setStatus('error');
        setErrorMessage('unreachable');
        setLastCheckedAt(new Date().toISOString());
      } finally {
        window.clearTimeout(timeoutId);
        inFlightRef.current = false;
      }
    },
    [currentVersion, fetchRemoteManifest, pendingServiceWorker, runtimeKind],
  );

  // Automatic check: startup + periodic interval + returning from background tab/window.
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const startupTimer = window.setTimeout(() => {
      void checkForUpdates('startup');
    }, startupDelayMs);

    const intervalTimer = window.setInterval(() => {
      void checkForUpdates('interval');
    }, checkIntervalMs);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdates('visibility');
      }
    };

    const onWindowFocus = () => {
      void checkForUpdates('visibility');
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onWindowFocus);

    return () => {
      window.clearTimeout(startupTimer);
      window.clearInterval(intervalTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onWindowFocus);
    };
  }, [checkForUpdates, checkIntervalMs, startupDelayMs]);

  const dismissUpdateBanner = useCallback(() => {
    const versionKey = latestVersion ?? currentVersion;
    dismissedRef.current = { version: versionKey, atMs: Date.now() };
    setBannerVisible(false);
    setApplyError(null);
  }, [currentVersion, latestVersion]);

  const applyUpdate = useCallback(async (): Promise<boolean> => {
    if (isApplyingUpdate) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setApplyError('offline');
      return false;
    }

    setIsApplyingUpdate(true);
    setApplyError(null);

    try {
      if (runtimeKind === 'desktop') {
        if (desktopInfo?.nativeUpdaterEnabled) {
          const res = await fetch('/_desktop/install-update', {
            method: 'POST',
            cache: 'no-store',
          });
          if (res.ok) {
            return true;
          }
        }

        const targetUrl = manifest?.downloadUrl ?? GITHUB_RELEASES_URL;
        const openRes = await fetch('/_desktop/open-release', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: targetUrl }),
          cache: 'no-store',
        });
        if (!openRes.ok) {
          throw new Error('desktop_release_open_failed');
        }
        setBannerVisible(false);
        return true;
      }

      // Web update: verify server responds before disrupting active playback, then activate SW + clear caches + reload.
      const relativeProbePath = `/api/version?current=${encodeURIComponent(currentVersion)}&_t=${Date.now()}`;
      let probe = await fetch(relativeProbePath, {
        method: 'GET',
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      }).catch(() => null);

      if (!probe || !probe.ok) {
        probe = await fetch(`/version.json?_t=${Date.now()}`, {
          method: 'GET',
          cache: 'no-store',
        });
      }
      if (!probe.ok) {
        throw new Error('web_probe_failed');
      }

      await activateWaitingServiceWorker();
      await clearBrowserCacheStorage();

      if (onWebReload) {
        onWebReload();
      } else if (typeof window !== 'undefined') {
        window.location.reload();
      }
      return true;
    } catch {
      if (mountedRef.current) {
        setApplyError('apply_failed');
      }
      return false;
    } finally {
      if (mountedRef.current) {
        setIsApplyingUpdate(false);
      }
    }
  }, [currentVersion, desktopInfo, isApplyingUpdate, manifest, onWebReload, runtimeKind]);

  const value = useMemo<UpdateContextValue>(
    () => ({
      currentVersion,
      latestVersion,
      status,
      runtimeKind,
      manifest,
      lastCheckedAt,
      errorMessage,
      applyError,
      bannerVisible,
      isChecking: status === 'checking',
      isApplyingUpdate,
      pendingServiceWorker,
      checkForUpdates,
      dismissUpdateBanner,
      applyUpdate,
    }),
    [
      applyError,
      applyUpdate,
      bannerVisible,
      checkForUpdates,
      currentVersion,
      dismissUpdateBanner,
      errorMessage,
      isApplyingUpdate,
      lastCheckedAt,
      latestVersion,
      manifest,
      pendingServiceWorker,
      runtimeKind,
      status,
    ],
  );

  return <UpdateContext.Provider value={value}>{children}</UpdateContext.Provider>;
}

export function useOptionalUpdate(): UpdateContextValue | null {
  return useContext(UpdateContext);
}
