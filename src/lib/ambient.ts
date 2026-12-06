export type Mood = "dawn" | "day" | "dusk" | "night";

export const MOOD_REFRESH_MS = 10 * 60 * 1000;
export const MAX_RIPPLES = 6;

/** The wallpaper mood for a local hour: dawn 5 to 8, day 8 to 17, dusk 17 to 20, night otherwise. */
export function moodForHour(hour: number): Mood {
  if (!Number.isFinite(hour)) {
    return "day";
  }
  const wrapped = ((Math.floor(hour) % 24) + 24) % 24;
  if (wrapped >= 20 || wrapped < 5) {
    return "night";
  }
  if (wrapped < 8) {
    return "dawn";
  }
  return wrapped < 17 ? "day" : "dusk";
}

export function canSpawnRipple(live: number): boolean {
  return live < MAX_RIPPLES;
}

/** Anything a click should reach instead of the wallpaper. */
export const WALLPAPER_BLOCKERS =
  "a, button, input, textarea, select, label, summary, [data-window], .os-panel, .os-menu, .notif-popover, .wipe-screen";

export interface ClosestLike {
  closest(selector: string): unknown;
}

export function isBareWallpaper(target: ClosestLike | null): boolean {
  return target !== null && !target.closest(WALLPAPER_BLOCKERS);
}

export const IDLE_MS = 60_000;

/** Milliseconds left before the visitor counts as idle, zero when that time has passed. */
export function idleRemaining(lastActivity: number, now: number): number {
  return Math.max(0, IDLE_MS - (now - lastActivity));
}

export interface DogConditions {
  view: string | undefined;
  reducedMotion: boolean;
  clockWidth: number;
}

/** The sleeping dog needs the desktop view, motion allowed, and a clock on screen to sit above. */
export function canShowSleepingDog(conditions: DogConditions): boolean {
  return (
    conditions.view === "desktop" &&
    !conditions.reducedMotion &&
    conditions.clockWidth > 0
  );
}
