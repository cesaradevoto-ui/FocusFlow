import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useUser } from "@clerk/react";
import { useCoins } from "@/contexts/coins";
import { THEME_ITEM_IDS, type ThemeId } from "@/lib/shopItems";

const STORAGE_KEY = "focusflow-active-theme";

interface ThemeContextValue {
  activeTheme: ThemeId;
  setActiveTheme: (theme: ThemeId) => void;
  /** whether the user owns a given theme (day is always owned) */
  ownsTheme: (theme: ThemeId) => boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function storageKey(userId: string) {
  return `${STORAGE_KEY}:${userId}`;
}

function readStoredTheme(userId: string | null): ThemeId {
  if (!userId) return "day";
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (raw === "day" || raw === "nature" || raw === "space") return raw;
  } catch {
    /* localStorage unavailable */
  }
  return "day";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { ownedItems, isLoading } = useCoins();
  const { isLoaded, user } = useUser();
  const userId = isLoaded ? user?.id ?? null : null;
  const [activeTheme, setActiveThemeState] = useState<ThemeId>("day");

  // Providers remain mounted when Clerk switches accounts, so rehydrate rather
  // than allowing the previous account's in-memory selection to leak through.
  useEffect(() => {
    setActiveThemeState(readStoredTheme(userId));
  }, [userId]);

  const ownsTheme = useCallback(
    (theme: ThemeId) => theme === "day" || ownedItems.includes(THEME_ITEM_IDS[theme]),
    [ownedItems]
  );

  const setActiveTheme = useCallback(
    (theme: ThemeId) => {
      if (!ownsTheme(theme)) return;
      setActiveThemeState(theme);
      try {
        if (userId) localStorage.setItem(storageKey(userId), theme);
      } catch {
        /* ignore */
      }
    },
    [ownsTheme, userId]
  );

  // If ownership data loads and the stored theme isn't owned, fall back to day.
  useEffect(() => {
    if (!isLoading && !ownsTheme(activeTheme)) {
      setActiveThemeState("day");
      try {
        if (userId) localStorage.setItem(storageKey(userId), "day");
      } catch {
        /* ignore */
      }
    }
  }, [isLoading, activeTheme, ownsTheme, userId]);

  return (
    <ThemeContext.Provider value={{ activeTheme, setActiveTheme, ownsTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
