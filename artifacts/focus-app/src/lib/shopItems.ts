export type ShopCategory = "theme" | "music" | "avatar";

export interface ShopItem {
  id: string;
  label: string;
  description: string;
  cost: number; // 0 = free
  category: ShopCategory;
  /** small emoji/visual preview used on the shop card */
  preview: string;
  /** optional image thumbnail (URL) shown instead of the emoji */
  previewImage?: string;
  /**
   * For music items — the audio filename under public/.
   * Swap real files in by dropping them into public/ and updating these constants.
   */
  filename?: string;
  /** stub items are not purchasable yet (coming in a later update) */
  stub?: boolean;
}

import daySceneUrl from "@/assets/themes/day-scene.jpg";
import natureSceneUrl from "@/assets/themes/nature-scene.jpg";
import spaceSceneUrl from "@/assets/themes/space-scene.jpg";

export const SHOP_ITEMS: ShopItem[] = [
  // ---- Themes ----
  {
    id: "theme-day",
    label: "Sunny Day",
    description: "Blue skies, gentle sun, and a lawn chair to lounge on.",
    cost: 0,
    category: "theme",
    preview: "☀️",
    previewImage: daySceneUrl,
  },
  {
    id: "theme-nature",
    label: "Woodland Retreat",
    description: "Sun rays through the trees while you relax in the forest.",
    cost: 20,
    category: "theme",
    preview: "🌲",
    previewImage: natureSceneUrl,
  },
  {
    id: "theme-space",
    label: "Space Station",
    description: "Float above Earth — and go for a spacewalk anytime.",
    cost: 50,
    category: "theme",
    preview: "🚀",
    previewImage: spaceSceneUrl,
  },
  // ---- Music ----
  {
    id: "music-lofi",
    label: "Lo-fi Chill Beats",
    description: "Mellow lo-fi loops to keep you in the zone.",
    cost: 15,
    category: "music",
    preview: "🎧",
    filename: "music_lofi_chill.mp3",
  },
  {
    id: "music-wind-chimes",
    label: "Calm Wind Chimes",
    description: "Gentle chimes and soft air to clear your mind.",
    cost: 15,
    category: "music",
    preview: "🎐",
    filename: "music_calm_wind_chimes.mp3",
  },
  {
    id: "music-light-rock",
    label: "Light Rock Adventure",
    description: "Upbeat acoustic rock that keeps energy high without distraction.",
    cost: 20,
    category: "music",
    preview: "🎸",
    filename: "music_light_rock_adventure.mp3",
  },
  // ---- Avatar & Pets (stubs until the customization system lands) ----
  {
    id: "avatar-outfits",
    label: "Avatar Outfits",
    description: "New looks for your focus buddy.",
    cost: 30,
    category: "avatar",
    preview: "🧢",
    stub: true,
  },
  {
    id: "pet-pack",
    label: "Pet Pack",
    description: "Adopt a new companion for your scenes.",
    cost: 40,
    category: "avatar",
    preview: "🐾",
    stub: true,
  },
];

export type ThemeId = "day" | "nature" | "space";

export const THEME_ITEM_IDS: Record<ThemeId, string> = {
  day: "theme-day",
  nature: "theme-nature",
  space: "theme-space",
};

/**
 * Default ambient audio filename per theme.
 * To swap in a real file: drop it into public/ and update the filename here.
 */
export const THEME_DEFAULT_TRACKS: Record<ThemeId, string> = {
  day: "ambient_day_birds.mp3",
  nature: "ambient_nature_crickets.mp3",
  space: "ambient_space_cinematic.mp3",
};

export function themeIdFromItemId(itemId: string): ThemeId | null {
  const entry = Object.entries(THEME_ITEM_IDS).find(([, v]) => v === itemId);
  return (entry?.[0] as ThemeId) ?? null;
}

/** Returns the ShopItem for a music track by ID, or undefined if not found. */
export function musicItemById(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((i) => i.category === "music" && i.id === id);
}
