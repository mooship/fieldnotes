import { describe, expect, it } from "vitest";
import {
  describeView,
  describeViewport,
  postsPerYear,
  prefersReducedMotion,
} from "./monitor";

describe("postsPerYear", () => {
  it("returns nothing for no posts", () => {
    expect(postsPerYear([])).toEqual([]);
  });

  it("counts posts by UTC year, oldest first, with the busiest year at 100", () => {
    const dates = [
      new Date("2024-03-01T00:00:00Z"),
      new Date("2026-01-10T00:00:00Z"),
      new Date("2026-06-10T00:00:00Z"),
      new Date("2026-12-31T23:00:00Z"),
      new Date("2026-02-02T00:00:00Z"),
      new Date("2024-12-01T00:00:00Z"),
    ];
    expect(postsPerYear(dates)).toEqual([
      { year: 2024, count: 2, share: 50 },
      { year: 2025, count: 0, share: 0 },
      { year: 2026, count: 4, share: 100 },
    ]);
  });

  it("rounds the share to a whole number", () => {
    const dates = [
      new Date("2025-01-01T00:00:00Z"),
      new Date("2026-01-01T00:00:00Z"),
      new Date("2026-02-01T00:00:00Z"),
      new Date("2026-03-01T00:00:00Z"),
    ];
    expect(postsPerYear(dates).map((row) => row.share)).toEqual([33, 100]);
  });
});

describe("describeViewport", () => {
  it("writes the size in CSS pixels", () => {
    expect(describeViewport(1280, 800)).toBe("1280 by 800 px");
  });
});

describe("describeView", () => {
  it("names the two views and says so for anything else", () => {
    expect(describeView("desktop")).toBe("Desktop");
    expect(describeView("plain")).toBe("Plain");
    expect(describeView(undefined)).toBe("Unknown");
  });
});

describe("prefersReducedMotion", () => {
  it("is true when the system asks for it", () => {
    expect(prefersReducedMotion(true, undefined)).toBe(true);
  });

  it("is true when the setting always reduces motion", () => {
    expect(prefersReducedMotion(false, "reduce")).toBe(true);
  });

  it("is false otherwise", () => {
    expect(prefersReducedMotion(false, undefined)).toBe(false);
    expect(prefersReducedMotion(false, "system")).toBe(false);
  });
});
