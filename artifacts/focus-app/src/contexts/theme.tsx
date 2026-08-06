import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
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

function readStoredTheme(): ThemeId {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === "day" || raw === "nature" || raw === "space") return raw;
  } catch {
    /* localStorage unavailable */
  }
  return "day";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { ownedItems, isLoading } = useCoins();
  const [activeTheme, setActiveThemeState] = useState<ThemeId>(readStoredTheme);

  const ownsTheme = useCallback(
    (theme: ThemeId) => theme === "day" || ownedItems.includes(THEME_ITEM_IDS[theme]),
    [ownedItems]
  );

  const setActiveTheme = useCallback(
    (theme: ThemeId) => {
      if (!ownsTheme(theme)) return;
      setActiveThemeState(theme);
      try {
        localStorage.setItem(STORAGE_KEY, theme);
      } catch {
        /* ignore */
      }
    },
    [ownsTheme]
  );

  // If ownership data loads and the stored theme isn't owned, fall back to day.
  useEffect(() => {
    if (!isLoading && !ownsTheme(activeTheme)) {
      setActiveThemeState("day");
      try {
        localStorage.setItem(STORAGE_KEY, "day");
      } catch {
        /* ignore */
      }
    }
  }, [isLoading, activeTheme, ownsTheme]);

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
