import { describe, expect, it } from "vitest";
import { APPS, CATEGORIES, filterApps } from "./apps";
import { ICON_NAMES } from "./icons";

describe("APPS", () => {
  it("gives every app a unique id", () => {
    expect(new Set(APPS.map((app) => app.id)).size).toBe(APPS.length);
  });

  it("uses only known icons and categories", () => {
    const categories = new Set(CATEGORIES.map((category) => category.id));
    for (const app of APPS) {
      expect(ICON_NAMES).toContain(app.icon);
      expect(categories.has(app.category)).toBe(true);
    }
  });

  it("makes every app either a page or a program", () => {
    for (const app of APPS) {
      expect(Boolean(app.href) !== Boolean(app.programWindow)).toBe(true);
    }
  });
});

describe("filterApps", () => {
  it("returns every app for an empty query", () => {
    expect(filterApps(APPS, "")).toHaveLength(APPS.length);
    expect(filterApps(APPS, "   ")).toHaveLength(APPS.length);
  });

  it("matches names and blurbs, ignoring case", () => {
    expect(filterApps(APPS, "TERMINAL").map((app) => app.id)).toEqual([
      "terminal",
    ]);
    expect(filterApps(APPS, "tea break").map((app) => app.id)).toEqual([
      "invaders",
    ]);
  });

  it("needs every word to match", () => {
    expect(filterApps(APPS, "tea terminal")).toEqual([]);
  });

  it("limits the result to one category", () => {
    const games = filterApps(APPS, "", "games");
    expect(games.map((app) => app.id)).toEqual(["invaders"]);
    expect(filterApps(APPS, "terminal", "games")).toEqual([]);
  });
});
