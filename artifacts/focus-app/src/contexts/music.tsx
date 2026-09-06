import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useUser } from "@clerk/react";
import { useCoins } from "@/contexts/coins";
import { useTheme } from "@/contexts/theme";
import { useAmbientMusic } from "@/hooks/useAmbientMusic";
import { SHOP_ITEMS, THEME_DEFAULT_TRACKS, type ThemeId } from "@/lib/shopItems";

/** Sentinel value meaning "follow the active theme's default track". */
export const THEME_DEFAULT_ID = "theme-default";

const STORAGE_KEY = "focusflow-active-track";

export interface MusicTrack {
  id: string;
  label: string;
  filename: string;
  isThemeDefault: boolean;
}

interface MusicContextValue {
  /** ID of the active track. Either THEME_DEFAULT_ID or a music item id. */
  activeTrackId: string;
  /** Set a specific track. Pass THEME_DEFAULT_ID to re-enable auto-follow. */
  setActiveTrackId: (id: string) => void;
  /** Theme default + every owned purchased music track. */
  availableTracks: MusicTrack[];
  /** The filename that is currently loaded in the audio element. */
  activeFilename: string;
  isPlaying: boolean;
  isReady: boolean;
  toggle: () => void;
  pause: () => void;
  volume: number;
  setVolume: (v: number) => void;
}

const MusicContext = createContext<MusicContextValue | null>(null);

function storageKey(userId: string) {
  return `${STORAGE_KEY}:${userId}`;
}

function readStoredTrackId(userId: string | null): string {
  if (!userId) return THEME_DEFAULT_ID;
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (raw) return raw;
  } catch {
    /* localStorage unavailable */
  }
  return THEME_DEFAULT_ID;
}

function resolveFilename(trackId: string, activeTheme: ThemeId): string {
  if (trackId === THEME_DEFAULT_ID) {
    return THEME_DEFAULT_TRACKS[activeTheme];
  }
  const item = SHOP_ITEMS.find((i) => i.category === "music" && i.id === trackId);
  // Graceful fallback: if item not found or has no filename, use theme default
  return item?.filename ?? THEME_DEFAULT_TRACKS[activeTheme];
}

export function MusicProvider({ children }: { children: ReactNode }) {
  const { ownedItems } = useCoins();
  const { activeTheme } = useTheme();
  const { isLoaded, user } = useUser();
  const userId = isLoaded ? user?.id ?? null : null;
  const [activeTrackId, setActiveTrackIdState] = useState<string>(THEME_DEFAULT_ID);

  useEffect(() => {
    setActiveTrackIdState(readStoredTrackId(userId));
  }, [userId]);

  // Available tracks: theme default (always) + owned purchased music tracks
  const availableTracks = useMemo<MusicTrack[]>(() => {
    const themeDefaultTrack: MusicTrack = {
      id: THEME_DEFAULT_ID,
      label: `Theme Default`,
      filename: THEME_DEFAULT_TRACKS[activeTheme],
      isThemeDefault: true,
    };

    const musicItems = SHOP_ITEMS.filter(
      (i) => i.category === "music" && !i.stub && ownedItems.includes(i.id)
    );

    const purchasedTracks: MusicTrack[] = musicItems.map((i) => ({
      id: i.id,
      label: i.label,
      filename: i.filename ?? THEME_DEFAULT_TRACKS[activeTheme],
      isThemeDefault: false,
    }));

    return [themeDefaultTrack, ...purchasedTracks];
  }, [ownedItems, activeTheme]);

  // If the stored track is no longer available (e.g. somehow invalid), fall back
  useEffect(() => {
    const isAvailable =
      activeTrackId === THEME_DEFAULT_ID ||
      availableTracks.some((t) => t.id === activeTrackId);
    if (!isAvailable) {
      setActiveTrackIdState(THEME_DEFAULT_ID);
    }
  }, [availableTracks, activeTrackId]);

  const activeFilename = useMemo(
    () => resolveFilename(activeTrackId, activeTheme),
    [activeTrackId, activeTheme]
  );

  const { isPlaying, isReady, toggle, pause, volume, setVolume } =
    useAmbientMusic(activeFilename, userId);

  const setActiveTrackId = useCallback((id: string) => {
    setActiveTrackIdState(id);
    try {
      if (userId) localStorage.setItem(storageKey(userId), id);
    } catch {
      /* ignore */
    }
  }, [userId]);

  return (
    <MusicContext.Provider
      value={{
        activeTrackId,
        setActiveTrackId,
        availableTracks,
        activeFilename,
        isPlaying,
        isReady,
        toggle,
        pause,
        volume,
        setVolume,
      }}
    >
      {children}
    </MusicContext.Provider>
  );
}

export function useMusic() {
  const ctx = useContext(MusicContext);
  if (!ctx) throw new Error("useMusic must be used within MusicProvider");
  return ctx;
}
