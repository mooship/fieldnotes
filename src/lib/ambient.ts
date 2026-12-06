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
