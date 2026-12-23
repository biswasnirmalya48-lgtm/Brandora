import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { getServerStatus, pullBookmarks, pushBookmarks } from './cloud';

export type TextScale = 'sm' | 'md' | 'lg' | 'xl';
export type ReadMode = 'paper' | 'dark';

export interface Settings {
  textScale: TextScale;
  readMode: ReadMode;
  easyRead: boolean;
}

export interface BookmarkInput {
  id: string;
  kind: 'brand' | 'story' | 'founder';
  title: string;
  subtitle?: string;
  path: string;
  image?: string;
}

export interface Bookmark extends BookmarkInput {
  savedAt: number;
}

/** 'checking' while asking the server, 'synced' when the database has the list, 'local' on this device only. */
export type CloudStatus = 'checking' | 'synced' | 'local';

interface PrefsValue {
  settings: Settings;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  bookmarks: Bookmark[];
  isSaved: (id: string) => boolean;
  toggleBookmark: (item: BookmarkInput) => void;
  removeBookmark: (id: string) => void;
  cloudStatus: CloudStatus;
}

const STORAGE_KEY = 'brandora.prefs.v1';
const SCALE: Record<TextScale, number> = { sm: 0.94, md: 1, lg: 1.09, xl: 1.18 };
const DEFAULT_SETTINGS: Settings = { textScale: 'md', readMode: 'paper', easyRead: false };

const PrefsContext = createContext<PrefsValue | undefined>(undefined);

function loadStored(): { settings: Settings; bookmarks: Bookmark[] } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { settings: DEFAULT_SETTINGS, bookmarks: [] };
    const parsed = JSON.parse(raw) as { settings?: Partial<Settings>; bookmarks?: Bookmark[] };
    return {
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
    };
  } catch {
    return { settings: DEFAULT_SETTINGS, bookmarks: [] };
  }
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(loadStored, []);
  const [settings, setSettings] = useState<Settings>(initial.settings);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(initial.bookmarks);
  const [cloudStatus, setCloudStatus] = useState<CloudStatus>('checking');
  const hydratedRef = useRef(false);
  const serverReadyRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ settings, bookmarks }));
    } catch {
      /* Storage may be unavailable (private mode). The app still works. */
    }
  }, [settings, bookmarks]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.text = settings.textScale;
    root.style.setProperty('--ui-scale', String(SCALE[settings.textScale]));
  }, [settings.textScale]);

  // Pull saved bookmarks from the database when it is on, then merge with this device.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const status = await getServerStatus();
      const canSync = Boolean(status?.database && status.databaseOk);
      if (cancelled) return;
      if (!canSync) {
        hydratedRef.current = true;
        setCloudStatus('local');
        return;
      }
      const remote = await pullBookmarks();
      if (cancelled) return;
      if (remote === null) {
        hydratedRef.current = true;
        setCloudStatus('local');
        return;
      }
      serverReadyRef.current = true;
      setBookmarks((local) => {
        const map = new Map<string, Bookmark>();
        for (const item of remote) map.set(item.id, item);
        for (const item of local) {
          const previous = map.get(item.id);
          if (!previous || item.savedAt > previous.savedAt) map.set(item.id, item);
        }
        return [...map.values()].sort((a, b) => b.savedAt - a.savedAt);
      });
      hydratedRef.current = true;
      setCloudStatus('synced');
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Push changes to the database after a short pause. Failures keep the list on this device.
  useEffect(() => {
    if (!hydratedRef.current || !serverReadyRef.current) return;
    const timer = window.setTimeout(async () => {
      const ok = await pushBookmarks(bookmarks);
      setCloudStatus(ok ? 'synced' : 'local');
    }, 700);
    return () => window.clearTimeout(timer);
  }, [bookmarks]);

  const setSetting = useCallback(<K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }, []);

  const isSaved = useCallback((id: string) => bookmarks.some((b) => b.id === id), [bookmarks]);

  const toggleBookmark = useCallback((item: BookmarkInput) => {
    setBookmarks((prev) => {
      if (prev.some((b) => b.id === item.id)) return prev.filter((b) => b.id !== item.id);
      return [{ ...item, savedAt: Date.now() }, ...prev];
    });
  }, []);

  const removeBookmark = useCallback((id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const value = useMemo<PrefsValue>(
    () => ({ settings, setSetting, bookmarks, isSaved, toggleBookmark, removeBookmark, cloudStatus }),
    [settings, setSetting, bookmarks, isSaved, toggleBookmark, removeBookmark, cloudStatus],
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): PrefsValue {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error('usePrefs must be used inside PrefsProvider');
  return ctx;
}
