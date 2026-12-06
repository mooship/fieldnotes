import { describe, expect, it } from "vitest";
import { canShowSleepingDog, IDLE_MS, idleRemaining } from "./ambient";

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
