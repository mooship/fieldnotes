import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CODE_COLOURS, codeTheme } from "./code-theme";
import { contrastRatio } from "./contrast";

const tokens = readFileSync("src/styles/tokens.css", "utf8");
const paperDeep = /--paper-deep:\s*(#[0-9a-f]{6})/i.exec(tokens)?.[1] ?? "";

describe("code theme", () => {
  it("reads the code block background from tokens.css", () => {
    expect(paperDeep).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it.each(Object.entries(CODE_COLOURS))(
    "%s keeps at least 5:1 on the code block background",
    (_role, colour) => {
      expect(contrastRatio(colour, paperDeep)).toBeGreaterThanOrEqual(5);
    }
  );

  it("gives every role its own colour so the highlighting stays visible", () => {
    const colours = Object.values(CODE_COLOURS);
    expect(new Set(colours).size).toBe(colours.length);
  });

  it("uses only palette colours for every token rule", () => {
    const palette = new Set<string>(Object.values(CODE_COLOURS));
    const used = codeTheme.tokenColors.map((rule) => rule.settings.foreground);
    expect(used.length).toBeGreaterThan(0);
    for (const colour of used) {
      expect(palette.has(colour)).toBe(true);
    }
    expect(codeTheme.fg).toBe(CODE_COLOURS.text);
  });
});
