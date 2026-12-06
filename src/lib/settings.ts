/** The part of `localStorage` the settings need, so tests can pass a plain fake. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
The custom properties an accent changes. The values for Fern, the default, are the
ones in `tokens.css`; a test keeps the two in step. Every pair meets the
contrast ratios listed in `tokens.css` (checked in `settings.test.ts`).
*/
export const ACCENTS = [
  {
    id: "fern",
    name: "Fern",
    tokens: {
      "--accent": "#5f9a45",
      "--accent-text": "#a8d98c",
      "--accent-btn": "#3a7227",
      "--accent-btn-hover": "#2d5a1e",
      "--link": "#275717",
      "--link-hover": "#1b3c10",
      "--signal": "#34681f",
      "--icon-accent-light": "#c4e6ae",
    },
  },
  {
    id: "rain",
    name: "Rain",
    tokens: {
      "--accent": "#5b7fc4",
      "--accent-text": "#a3bdf2",
      "--accent-btn": "#3c5da6",
      "--accent-btn-hover": "#2f4b8a",
      "--link": "#2b4a8c",
      "--link-hover": "#1d3466",
      "--signal": "#3a5ca3",
      "--icon-accent-light": "#b9cdf5",
    },
  },
  {
    id: "clay",
    name: "Clay",
    tokens: {
      "--accent": "#b86a42",
      "--accent-text": "#eba98a",
      "--accent-btn": "#9b4a27",
      "--accent-btn-hover": "#803b1e",
      "--link": "#8a3f1f",
      "--link-hover": "#6b2f15",
      "--signal": "#a04b27",
      "--icon-accent-light": "#e6b799",
    },
  },
  {
    id: "heather",
    name: "Heather",
    tokens: {
      "--accent": "#8e63a8",
      "--accent-text": "#d2b0e6",
      "--accent-btn": "#7a4a96",
      "--accent-btn-hover": "#613a78",
      "--link": "#69397f",
      "--link-hover": "#4d2b5f",
      "--signal": "#7d4d97",
      "--icon-accent-light": "#dcc3ec",
    },
  },
  {
    id: "rowan",
    name: "Rowan",
    tokens: {
      "--accent": "#c2466b",
      "--accent-text": "#f2a5ba",
      "--accent-btn": "#a62b52",
      "--accent-btn-hover": "#862141",
      "--link": "#8c1f43",
      "--link-hover": "#6a1733",
      "--signal": "#a62b52",
      "--icon-accent-light": "#f6bccb",
    },
  },
] as const;

export const TEXT_SIZES = [
  { id: "default", name: "Default", scale: "100%" },
  { id: "large", name: "Large", scale: "112.5%" },
  { id: "larger", name: "Larger", scale: "125%" },
] as const;

export const MOTIONS = [
  { id: "system", name: "Follow system" },
  { id: "reduce", name: "Always reduce" },
] as const;

export type AccentId = (typeof ACCENTS)[number]["id"];
export type TextSizeId = (typeof TEXT_SIZES)[number]["id"];
export type MotionId = (typeof MOTIONS)[number]["id"];

export interface Appearance {
  accent: AccentId;
  textSize: TextSizeId;
  motion: MotionId;
}

export const DEFAULT_APPEARANCE: Appearance = {
  accent: "fern",
  textSize: "default",
  motion: "system",
};

/** Each choice has its own key. Sound keeps `timothybrits-sound`, owned by the sound toggle. */
export const STORAGE_KEYS: Record<keyof Appearance, string> = {
  accent: "timothybrits-accent",
  textSize: "timothybrits-text-size",
  motion: "timothybrits-motion",
};

function choose<T extends string>(
  options: readonly { id: T }[],
  raw: string | null,
  fallback: T
): T {
  return options.find((option) => option.id === raw)?.id ?? fallback;
}

export function parseAccent(raw: string | null): AccentId {
  return choose(ACCENTS, raw, DEFAULT_APPEARANCE.accent);
}

export function parseTextSize(raw: string | null): TextSizeId {
  return choose(TEXT_SIZES, raw, DEFAULT_APPEARANCE.textSize);
}

export function parseMotion(raw: string | null): MotionId {
  return choose(MOTIONS, raw, DEFAULT_APPEARANCE.motion);
}

export function accentTokens(id: AccentId): Record<string, string> {
  return {
    ...(ACCENTS.find((accent) => accent.id === id) ?? ACCENTS[0]).tokens,
  };
}

/** The root font size for a text size, as a percentage so a browser default still counts. */
export function fontScale(id: TextSizeId): string {
  return (TEXT_SIZES.find((size) => size.id === id) ?? TEXT_SIZES[0]).scale;
}

/** Saved choices, or the defaults when storage is missing, blocked or holds junk. */
export function readAppearance(storage: StorageLike | undefined): Appearance {
  try {
    return {
      accent: parseAccent(storage?.getItem(STORAGE_KEYS.accent) ?? null),
      textSize: parseTextSize(storage?.getItem(STORAGE_KEYS.textSize) ?? null),
      motion: parseMotion(storage?.getItem(STORAGE_KEYS.motion) ?? null),
    };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

/** Storage can be blocked: the choice then lasts for this page only. */
export function saveChoice(
  storage: StorageLike | undefined,
  name: keyof Appearance,
  value: string
): void {
  try {
    storage?.setItem(STORAGE_KEYS[name], value);
  } catch {
    return;
  }
}

export function resetAppearance(storage: StorageLike | undefined): void {
  try {
    for (const key of Object.values(STORAGE_KEYS)) {
      storage?.removeItem(key);
    }
  } catch {
    return;
  }
}
