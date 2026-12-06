import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contrastRatio } from "./contrast";
import {
  ACCENTS,
  DEFAULT_APPEARANCE,
  MOTIONS,
  parseAccent,
  parseMotion,
  parseTextSize,
  readAppearance,
  resetAppearance,
  STORAGE_KEYS,
  type StorageLike,
  saveChoice,
  TEXT_SIZES,
} from "./settings";
import { resolveView } from "./view";

const PAPER = "#f6f2ea";
const PANEL = "#2a2622";
const PAPER_DEEP = "#e9e3d7";
const WHITE = "#ffffff";

/** The declarations of the one rule with this exact selector. */
function cssBlock(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return Object.fromEntries(
    body
      .split(";")
      .map((line) => line.split(":").map((part) => part.trim()))
      .filter((pair) => pair.length === 2)
  );
}

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: StorageLike & { data: Map<string, string> } = {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
  return storage;
}

const blockedStorage: StorageLike = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
  removeItem: () => {
    throw new Error("blocked");
  },
};

describe("ACCENTS", () => {
  it("lists Fern first and defaults to it", () => {
    expect(ACCENTS.map((accent) => accent.name)).toEqual([
      "Fern",
      "Rain",
      "Clay",
      "Heather",
      "Rowan",
    ]);
    expect(DEFAULT_APPEARANCE.accent).toBe("fern");
    expect(ACCENTS[0].id).toBe(DEFAULT_APPEARANCE.accent);
  });

  it("gives every accent its own id and its own colours", () => {
    expect(new Set(ACCENTS.map((accent) => accent.id)).size).toBe(
      ACCENTS.length
    );
    expect(
      new Set(ACCENTS.map((accent) => accent.tokens["--accent-btn"])).size
    ).toBe(ACCENTS.length);
  });

  it("keeps Fern green and Rowan crimson, apart from the close button and Clay", () => {
    const hue = (hex: string) => {
      const [red, green, blue] = [1, 3, 5].map(
        (index) => Number.parseInt(hex.slice(index, index + 2), 16) / 255
      );
      const max = Math.max(red, green, blue);
      const span = max - Math.min(red, green, blue);
      const base =
        max === red
          ? ((green - blue) / span) % 6
          : max === green
            ? (blue - red) / span + 2
            : (red - green) / span + 4;
      return (base * 60 + 360) % 360;
    };
    const apart = (first: string, second: string) => {
      const gap = Math.abs(hue(first) - hue(second));
      return Math.min(gap, 360 - gap);
    };
    const button = (id: string) =>
      (ACCENTS.find((accent) => accent.id === id) as (typeof ACCENTS)[number])
        .tokens["--accent-btn"];
    expect(hue(button("fern"))).toBeGreaterThan(90);
    expect(hue(button("fern"))).toBeLessThan(150);
    expect(apart(button("fern"), "#0d3a45")).toBeGreaterThanOrEqual(60);
    expect(apart(button("fern"), "#7fc4d6")).toBeGreaterThanOrEqual(60);
    expect(apart(button("fern"), "#e3c76f")).toBeGreaterThanOrEqual(30);
    expect(apart(button("rowan"), "#b3392a")).toBeGreaterThanOrEqual(25);
    expect(apart(button("rowan"), button("clay"))).toBeGreaterThanOrEqual(25);
  });

  it("gives every accent the same set of tokens", () => {
    const names = Object.keys(ACCENTS[0].tokens).sort();
    for (const accent of ACCENTS) {
      expect(Object.keys(accent.tokens).sort()).toEqual(names);
    }
  });

  it("keeps every accent equal to its block in tokens.css", () => {
    const css = readFileSync("src/styles/tokens.css", "utf8");
    for (const [name, value] of Object.entries(ACCENTS[0].tokens)) {
      expect(css).toContain(`${name}: ${value};`);
    }
    for (const accent of ACCENTS.slice(1)) {
      expect(cssBlock(css, `html[data-accent="${accent.id}"]`)).toEqual(
        accent.tokens
      );
    }
  });

  it("keeps every text size equal to its block in tokens.css", () => {
    const css = readFileSync("src/styles/tokens.css", "utf8");
    for (const size of TEXT_SIZES.slice(1)) {
      expect(cssBlock(css, `html[data-text-size="${size.id}"]`)).toEqual({
        "font-size": size.scale,
      });
    }
  });

  for (const accent of ACCENTS) {
    it(`keeps ${accent.name} readable on the documented surfaces`, () => {
      const { tokens } = accent;
      expect(
        contrastRatio(WHITE, tokens["--accent-btn"])
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(WHITE, tokens["--accent-btn-hover"])
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(tokens["--accent-text"], PANEL)
      ).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens["--link"], PAPER)).toBeGreaterThanOrEqual(
        4.5
      );
      expect(
        contrastRatio(tokens["--link-hover"], PAPER)
      ).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens["--signal"], PAPER)).toBeGreaterThanOrEqual(
        4.5
      );
      expect(contrastRatio(WHITE, tokens["--accent"])).toBeGreaterThanOrEqual(
        3
      );
      expect(
        contrastRatio(tokens["--link"], PAPER_DEEP)
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(tokens["--signal"], PAPER_DEEP)
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(tokens["--link-hover"], PAPER_DEEP)
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(tokens["--accent-text"], "#0f1c21")
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(tokens["--link-hover"], tokens["--link"])
      ).toBeGreaterThan(1);
      expect(
        contrastRatio(WHITE, tokens["--accent-btn-hover"])
      ).toBeGreaterThan(contrastRatio(WHITE, tokens["--accent-btn"]));
    });
  }
});

describe("parsers", () => {
  it("accept every known id", () => {
    for (const accent of ACCENTS) {
      expect(parseAccent(accent.id)).toBe(accent.id);
    }
    for (const size of TEXT_SIZES) {
      expect(parseTextSize(size.id)).toBe(size.id);
    }
    for (const motion of MOTIONS) {
      expect(parseMotion(motion.id)).toBe(motion.id);
    }
  });

  it("fall back to the default for anything else", () => {
    expect(parseAccent(null)).toBe("fern");
    expect(parseAccent("pink")).toBe("fern");
    expect(parseAccent("sage")).toBe("fern");
    expect(parseAccent("petrol")).toBe("fern");
    expect(parseTextSize(null)).toBe("default");
    expect(parseTextSize("huge")).toBe("default");
    expect(parseMotion(null)).toBe("system");
    expect(parseMotion("never")).toBe("system");
  });
});

describe("readAppearance", () => {
  it("returns the defaults for empty storage", () => {
    expect(readAppearance(fakeStorage())).toEqual(DEFAULT_APPEARANCE);
  });

  it("reads each saved choice and ignores invalid ones", () => {
    const storage = fakeStorage({
      [STORAGE_KEYS.accent]: "clay",
      [STORAGE_KEYS.textSize]: "larger",
      [STORAGE_KEYS.motion]: "sideways",
    });
    expect(readAppearance(storage)).toEqual({
      accent: "clay",
      textSize: "larger",
      motion: "system",
    });
  });

  it("returns the defaults when storage is missing or blocked", () => {
    expect(readAppearance(undefined)).toEqual(DEFAULT_APPEARANCE);
    expect(readAppearance(blockedStorage)).toEqual(DEFAULT_APPEARANCE);
  });
});

describe("saveChoice and resetAppearance", () => {
  it("stores each choice under its own key", () => {
    const storage = fakeStorage();
    saveChoice(storage, "accent", "clay");
    saveChoice(storage, "textSize", "large");
    saveChoice(storage, "motion", "reduce");
    expect(Object.fromEntries(storage.data)).toEqual({
      "timothybrits-accent": "clay",
      "timothybrits-text-size": "large",
      "timothybrits-motion": "reduce",
    });
  });

  it("removes every key on reset", () => {
    const storage = fakeStorage({
      [STORAGE_KEYS.accent]: "clay",
      [STORAGE_KEYS.textSize]: "large",
      [STORAGE_KEYS.motion]: "reduce",
      "timothybrits-sound": "off",
    });
    resetAppearance(storage);
    expect(Object.fromEntries(storage.data)).toEqual({
      "timothybrits-sound": "off",
    });
  });

  it("never throws when storage is missing or blocked", () => {
    expect(() => saveChoice(undefined, "accent", "clay")).not.toThrow();
    expect(() => saveChoice(blockedStorage, "accent", "clay")).not.toThrow();
    expect(() => resetAppearance(undefined)).not.toThrow();
    expect(() => resetAppearance(blockedStorage)).not.toThrow();
  });
});

describe("early appearance script", () => {
  const source = readFileSync("src/scripts/appearance-early.js", "utf8");
  const run = () => new Function(source)();
  const root = document.documentElement;

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    for (const name of ["accent", "textSize", "motion", "view"]) {
      delete root.dataset[name];
    }
  });

  it("uses the same ids, keys and defaults as settings.ts", () => {
    const listed = [...source.matchAll(/\[([^\]]*)\]/g)].map((match) =>
      [...match[1].matchAll(/"([^"]*)"/g)].map((id) => id[1])
    );
    const ids = (list: readonly { id: string }[]) =>
      list.map((option) => option.id);
    expect(listed).toContainEqual(ids(ACCENTS));
    expect(listed).toContainEqual(ids(TEXT_SIZES));
    expect(listed).toContainEqual(ids(MOTIONS));
    for (const key of Object.values(STORAGE_KEYS)) {
      expect(source).toContain(`"${key}"`);
    }
    expect(source).toContain(`"${DEFAULT_APPEARANCE.accent}"`);
    expect(source).toContain(`"${DEFAULT_APPEARANCE.textSize}"`);
    expect(source).toContain(`"${DEFAULT_APPEARANCE.motion}"`);
  });

  it("applies saved choices to the root", () => {
    localStorage.setItem(STORAGE_KEYS.accent, "rowan");
    localStorage.setItem(STORAGE_KEYS.textSize, "large");
    localStorage.setItem(STORAGE_KEYS.motion, "reduce");
    run();
    expect(root.dataset.accent).toBe("rowan");
    expect(root.dataset.textSize).toBe("large");
    expect(root.dataset.motion).toBe("reduce");
  });

  it("falls back to the defaults for nothing, junk or legacy ids", () => {
    run();
    expect(root.dataset.accent).toBe("fern");
    localStorage.setItem(STORAGE_KEYS.accent, "petrol");
    localStorage.setItem(STORAGE_KEYS.textSize, "huge");
    localStorage.setItem(STORAGE_KEYS.motion, "none");
    run();
    expect(root.dataset.accent).toBe("fern");
    expect(root.dataset.textSize).toBe("default");
    expect(root.dataset.motion).toBe("system");
  });

  it("does not throw when storage is blocked", () => {
    vi.stubGlobal("localStorage", blockedStorage);
    expect(run).not.toThrow();
    expect(root.dataset.accent).toBeUndefined();
  });

  it("settles the view exactly as resolveView does, for every input", () => {
    const queries = [null, "", "plain", "desktop", "Plain", "foo"];
    const stores = [null, "plain", "desktop", "garbage"];
    for (const query of queries) {
      for (const stored of stores) {
        localStorage.clear();
        if (stored !== null) {
          localStorage.setItem("timothybrits-view", stored);
        }
        window.history.pushState(
          {},
          "",
          query === null ? "/" : `/?view=${query}`
        );
        run();
        expect(root.dataset.view, `view=${query} stored=${stored}`).toBe(
          resolveView(query, stored)
        );
      }
    }
    window.history.pushState({}, "", "/");
  });

  it("still follows the query when storage cannot be read or written", () => {
    vi.stubGlobal("localStorage", blockedStorage);
    window.history.pushState({}, "", "/?view=plain");
    run();
    expect(root.dataset.view).toBe("plain");
    window.history.pushState({}, "", "/");
    run();
    expect(root.dataset.view).toBe("desktop");
  });

  it("reads a stored plain view even when writing fails", () => {
    const store = new Map([["timothybrits-view", "plain"]]);
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => undefined,
      clear: () => undefined,
    });
    run();
    expect(root.dataset.view).toBe("plain");
  });
});
