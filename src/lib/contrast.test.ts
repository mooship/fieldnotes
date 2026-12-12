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
});

/** Reads the custom properties of one scheme out of tokens.css. */
function scheme(dark: boolean): Record<string, string> {
  const css = readFileSync("src/styles/tokens.css", "utf8");
  const [light, afterMedia] = css.split("@media (prefers-color-scheme: dark)");
  const read = (block: string) =>
    Object.fromEntries(
      [...block.matchAll(/--([a-z-]+): (#[0-9a-f]{6});/gi)].map((match) => [
        match[1],
        match[2],
      ])
    );
  return dark ? { ...read(light), ...read(afterMedia ?? "") } : read(light);
}

describe.each([
  ["day", false],
  ["night", true],
])("the %s sheet", (_name, dark) => {
  const colour = scheme(dark);
  const ratio = (foreground: string, background: string) =>
    contrastRatio(colour[foreground] as string, colour[background] as string);

  it("holds AAA (7:1) for body text and links on paper and on the deeper surface", () => {
    for (const background of ["paper", "paper-deep"]) {
      for (const foreground of ["ink", "ink-soft", "link"]) {
        expect(ratio(foreground, background)).toBeGreaterThanOrEqual(7);
      }
    }
  });

  it("keeps the muted metadata colour above AA on both surfaces", () => {
    expect(ratio("muted", "paper")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("muted", "paper-deep")).toBeGreaterThanOrEqual(4.5);
  });

  it("holds AAA for button text on the accent and for the skip link", () => {
    expect(ratio("on-signal", "signal")).toBeGreaterThanOrEqual(7);
    expect(ratio("paper", "ink")).toBeGreaterThanOrEqual(7);
  });

  it("keeps the focus ring and the rules visible against paper (3:1)", () => {
    expect(ratio("signal", "paper")).toBeGreaterThanOrEqual(3);
    expect(ratio("rule", "paper")).toBeGreaterThanOrEqual(3);
  });

  it("keeps the suns and the plumbob visible against paper (3:1)", () => {
    expect(ratio("star-core", "paper")).toBeGreaterThanOrEqual(3);
    expect(ratio("plumbob", "paper")).toBeGreaterThanOrEqual(3);
  });

  it("keeps selected text readable", () => {
    expect(ratio("selection-fg", "selection-bg")).toBeGreaterThanOrEqual(7);
  });
});

describe("the code block surface", () => {
  it("is the same light surface in both schemes, with readable ink", () => {
    const light = scheme(false);
    const dark = scheme(true);
    expect(dark["code-bg"]).toBe(light["code-bg"]);
    expect(
      contrastRatio(light["code-ink"] as string, light["code-bg"] as string)
    ).toBeGreaterThanOrEqual(7);
  });
});

describe("the star map sky", () => {
  it("is the same dark sky in both schemes, with readable planet names", () => {
    const light = scheme(false);
    const dark = scheme(true);
    expect(dark["star-sky"]).toBe(light["star-sky"]);
    expect(
      contrastRatio(light["star-label"] as string, light["star-sky"] as string)
    ).toBeGreaterThanOrEqual(7);
  });
});
