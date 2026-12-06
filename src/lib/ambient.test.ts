import { describe, expect, it } from "vitest";
import {
  canShowSleepingDog,
  canSpawnRipple,
  IDLE_MS,
  idleRemaining,
  isBareWallpaper,
  MAX_RIPPLES,
  MOOD_REFRESH_MS,
  moodForHour,
  WALLPAPER_BLOCKERS,
} from "./ambient";

describe("moodForHour", () => {
  it("covers all twenty-four hours with four moods", () => {
    const moods = Array.from({ length: 24 }, (_, hour) => moodForHour(hour));
    expect(new Set(moods)).toEqual(new Set(["dawn", "day", "dusk", "night"]));
  });

  it("changes at 5, 8, 17 and 20", () => {
    expect(moodForHour(4)).toBe("night");
    expect(moodForHour(5)).toBe("dawn");
    expect(moodForHour(7)).toBe("dawn");
    expect(moodForHour(8)).toBe("day");
    expect(moodForHour(16)).toBe("day");
    expect(moodForHour(17)).toBe("dusk");
    expect(moodForHour(19)).toBe("dusk");
    expect(moodForHour(20)).toBe("night");
    expect(moodForHour(0)).toBe("night");
    expect(moodForHour(23)).toBe("night");
  });

  it("wraps, floors, and falls back to day for nonsense", () => {
    expect(moodForHour(29)).toBe("dawn");
    expect(moodForHour(-1)).toBe("night");
    expect(moodForHour(7.9)).toBe("dawn");
    expect(moodForHour(Number.NaN)).toBe("day");
    expect(moodForHour(Number.POSITIVE_INFINITY)).toBe("day");
  });

  it("is re-read every ten minutes", () => {
    expect(MOOD_REFRESH_MS).toBe(600_000);
  });
});

describe("ripples", () => {
  it("allows up to six at once", () => {
    expect(MAX_RIPPLES).toBe(6);
    expect(canSpawnRipple(0)).toBe(true);
    expect(canSpawnRipple(5)).toBe(true);
    expect(canSpawnRipple(6)).toBe(false);
    expect(canSpawnRipple(9)).toBe(false);
  });

  it("only starts on bare wallpaper", () => {
    const over = (hit: boolean) => ({
      closest: (selector: string) => {
        expect(selector).toBe(WALLPAPER_BLOCKERS);
        return hit ? {} : null;
      },
    });
    expect(isBareWallpaper(over(false))).toBe(true);
    expect(isBareWallpaper(over(true))).toBe(false);
    expect(isBareWallpaper(null)).toBe(false);
  });

  it("blocks windows, links, buttons, the panel and the menu", () => {
    for (const part of [
      "a",
      "button",
      "input",
      "[data-window]",
      ".os-panel",
      ".os-menu",
    ]) {
      expect(WALLPAPER_BLOCKERS).toContain(part);
    }
  });
});

describe("idleRemaining", () => {
  it("counts down from the last activity", () => {
    expect(IDLE_MS).toBe(60_000);
    expect(idleRemaining(1000, 1000)).toBe(60_000);
    expect(idleRemaining(1000, 31_000)).toBe(30_000);
  });

  it("is zero once the time is up, never negative", () => {
    expect(idleRemaining(0, 60_000)).toBe(0);
    expect(idleRemaining(0, 90_000)).toBe(0);
  });
});

describe("canShowSleepingDog", () => {
  const base = { view: "desktop", reducedMotion: false, clockWidth: 60 };

  it("shows on the desktop view with motion allowed and a clock to sit by", () => {
    expect(canShowSleepingDog(base)).toBe(true);
  });

  it("stays away in plain view, under reduced motion or with no clock", () => {
    expect(canShowSleepingDog({ ...base, view: "plain" })).toBe(false);
    expect(canShowSleepingDog({ ...base, reducedMotion: true })).toBe(false);
    expect(canShowSleepingDog({ ...base, clockWidth: 0 })).toBe(false);
  });
});
