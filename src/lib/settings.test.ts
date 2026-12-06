import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import {
  ACCENTS,
  type AccentId,
  accentTokens,
  DEFAULT_APPEARANCE,
  fontScale,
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
  type TextSizeId,
} from "./settings";

const PAPER = "#f6f2ea";
const PANEL = "#2a2622";
const PAPER_DEEP = "#e9e3d7";
const WHITE = "#ffffff";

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
  it("starts with Rain, Clay and Heather and defaults to Rain", () => {
    expect(ACCENTS.map((accent) => accent.name)).toEqual([
      "Rain",
      "Clay",
      "Heather",
    ]);
    expect(DEFAULT_APPEARANCE.accent).toBe("rain");
  });

  it("gives every accent the same set of tokens", () => {
    const names = Object.keys(ACCENTS[0].tokens).sort();
    for (const accent of ACCENTS) {
      expect(Object.keys(accent.tokens).sort()).toEqual(names);
    }
  });

  it("keeps the Rain accent equal to the values in tokens.css", () => {
    const css = readFileSync("src/styles/tokens.css", "utf8");
    for (const [name, value] of Object.entries(ACCENTS[0].tokens)) {
      expect(css).toContain(`${name}: ${value};`);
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
    expect(parseAccent(null)).toBe("rain");
    expect(parseAccent("pink")).toBe("rain");
    expect(parseAccent("sage")).toBe("rain");
    expect(parseAccent("petrol")).toBe("rain");
    expect(parseTextSize(null)).toBe("default");
    expect(parseTextSize("huge")).toBe("default");
    expect(parseMotion(null)).toBe("system");
    expect(parseMotion("never")).toBe("system");
  });
});

describe("accentTokens and fontScale", () => {
  it("returns the tokens of one accent", () => {
    expect(accentTokens("clay")["--accent-btn"]).toBe(
      ACCENTS[1].tokens["--accent-btn"]
    );
  });

  it("falls back to Rain and the default size for an unknown id", () => {
    expect(accentTokens("nope" as AccentId)).toEqual(ACCENTS[0].tokens);
    expect(fontScale("nope" as TextSizeId)).toBe("100%");
  });

  it("scales the root font size, never below the default", () => {
    expect(fontScale("default")).toBe("100%");
    expect(fontScale("large")).toBe("112.5%");
    expect(fontScale("larger")).toBe("125%");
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
