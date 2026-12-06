import { describe, expect, it } from "vitest";
import { APPS, type AppEntry, CATEGORIES, countApps, filterApps } from "./apps";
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

describe("countApps", () => {
  const sample: AppEntry[] = [
    {
      id: "a",
      name: "A",
      blurb: "",
      category: "pages",
      icon: "dino",
      href: "/",
    },
    {
      id: "b",
      name: "B",
      blurb: "",
      category: "pages",
      icon: "dino",
      href: "/",
      window: "b",
    },
    {
      id: "c",
      name: "C",
      blurb: "",
      category: "pages",
      icon: "dino",
      href: "/now",
    },
    {
      id: "d",
      name: "D",
      blurb: "",
      category: "feeds",
      icon: "rss",
      href: "/rss.xml",
    },
    {
      id: "e",
      name: "E",
      blurb: "",
      category: "system",
      icon: "terminal",
      programWindow: "e",
    },
  ];

  it("counts distinct page addresses, leaving feeds out", () => {
    expect(countApps(sample).pages).toBe(2);
  });

  it("counts programs", () => {
    expect(countApps(sample).programs).toBe(1);
  });

  it("describes the real catalogue", () => {
    const counts = countApps(APPS);
    expect(counts.pages).toBeGreaterThan(0);
    expect(counts.programs).toBeGreaterThan(0);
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
    expect(filterApps(APPS, "quiet synth").map((app) => app.id)).toEqual([
      "music",
    ]);
  });

  it("needs every word to match", () => {
    expect(filterApps(APPS, "tea terminal")).toEqual([]);
  });

  it("limits the result to one category", () => {
    const media = filterApps(APPS, "", "media");
    expect(media.map((app) => app.id)).toEqual(["music"]);
    expect(filterApps(APPS, "terminal", "media")).toEqual([]);
    const games = filterApps(APPS, "", "games");
    expect(games.map((app) => app.id)).toEqual(["digsite"]);
    expect(filterApps(APPS, "terminal", "games")).toEqual([]);
  });

  it("finds Dig Site by its blurb", () => {
    expect(filterApps(APPS, "tea break").map((app) => app.id)).toEqual([
      "digsite",
    ]);
  });
});
