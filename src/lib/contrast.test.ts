import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio, relativeLuminance } from "./contrast";

describe("relativeLuminance", () => {
  it("is 0 for black and 1 for white", () => {
    expect(relativeLuminance("#000000")).toBe(0);
    expect(relativeLuminance("#ffffff")).toBe(1);
  });

  it("accepts three digit and upper case colours", () => {
    expect(relativeLuminance("#FFF")).toBe(1);
    expect(relativeLuminance("#abc")).toBeCloseTo(
      relativeLuminance("#aabbcc"),
      10
    );
  });

  it("rejects anything that is not a hex colour", () => {
    expect(() => relativeLuminance("red")).toThrow("Not a hex colour: red");
  });
});

describe("contrastRatio", () => {
  it("is 21 for black on white, in either order", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 5);
  });

  it("is 1 for a colour on itself", () => {
    expect(contrastRatio("#5b7fc4", "#5b7fc4")).toBe(1);
  });

  it("matches the ratios documented for the default Petrichor palette", () => {
    expect(contrastRatio("#26231f", "#f6f2ea")).toBeCloseTo(14.01, 1);
    expect(contrastRatio("#48433b", "#f6f2ea")).toBeCloseTo(8.78, 1);
    expect(contrastRatio("#275717", "#f6f2ea")).toBeCloseTo(7.64, 1);
    expect(contrastRatio("#34681f", "#f6f2ea")).toBeCloseTo(5.98, 1);
    expect(contrastRatio("#f2eee6", "#2a2622")).toBeCloseTo(12.97, 1);
    expect(contrastRatio("#bdb5a8", "#2a2622")).toBeCloseTo(7.39, 1);
    expect(contrastRatio("#a8d98c", "#2a2622")).toBeCloseTo(9.27, 1);
    expect(contrastRatio("#ffffff", "#3a7227")).toBeCloseTo(5.81, 1);
    expect(contrastRatio("#ffffff", "#b3392a")).toBeCloseTo(5.94, 1);
  });

  it("keeps white text above 4.5 on every wallpaper mood, worst case", () => {
    const css = readFileSync("src/styles/tokens.css", "utf8");
    const value = (name: string) =>
      new RegExp(`${name}: (#[0-9a-f]{6});`).exec(css)?.[1] as string;
    const channel = (hex: string, index: number) =>
      Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
    const underRing = (hex: string) =>
      `#${[0, 1, 2]
        .map((index) =>
          Math.round(channel(hex, index) * 0.93 + 255 * 0.07)
            .toString(16)
            .padStart(2, "0")
        )
        .join("")}`;
    for (const mood of ["", "-dawn", "-dusk", "-night"]) {
      const base = value(`--desktop${mood}`);
      const glow = value(`--desktop-glow${mood}`);
      expect(contrastRatio("#ffffff", base)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio("#ffffff", glow)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio("#ffffff", underRing(glow))).toBeGreaterThanOrEqual(
        4.5
      );
    }
  });

  it("keeps the four wallpaper moods visibly different", () => {
    const css = readFileSync("src/styles/tokens.css", "utf8");
    const value = (name: string) =>
      new RegExp(`${name}: (#[0-9a-f]{6});`).exec(css)?.[1] as string;
    const channel = (hex: string, index: number) =>
      Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
    const distance = (first: string, second: string) =>
      Math.hypot(
        ...[0, 1, 2].map(
          (index) => channel(first, index) - channel(second, index)
        )
      );
    const moods = ["", "-dawn", "-dusk", "-night"];
    for (const [index, first] of moods.entries()) {
      for (const second of moods.slice(index + 1)) {
        expect(
          distance(value(`--desktop${first}`), value(`--desktop${second}`))
        ).toBeGreaterThanOrEqual(40);
        expect(
          distance(
            value(`--desktop-glow${first}`),
            value(`--desktop-glow${second}`)
          )
        ).toBeGreaterThanOrEqual(40);
      }
    }
  });

  it("keeps every Dig Site number readable on a dug tile", () => {
    const digits = [
      "#1f4fa3",
      "#2c6a1e",
      "#a5271f",
      "#5b2a8c",
      "#7a3d12",
      "#0b6470",
      "#26231f",
      "#5a5a55",
    ];
    for (const digit of digits) {
      expect(contrastRatio(digit, "#e9e3d7")).toBeGreaterThanOrEqual(4.5);
    }
    expect(new Set(digits).size).toBe(8);
  });

  it("keeps Dig Site covered tiles and glyphs distinct enough to see", () => {
    expect(contrastRatio("#b79b73", "#48433b")).toBeGreaterThanOrEqual(3);
    expect(contrastRatio("#c9b08b", "#48433b")).toBeGreaterThanOrEqual(3);
    expect(contrastRatio("#0d3a45", "#b79b73")).toBeGreaterThanOrEqual(3);
    expect(contrastRatio("#26231f", "#b79b73")).toBeGreaterThanOrEqual(3);
  });
});
