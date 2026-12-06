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
    expect(contrastRatio("#7a9a58", "#7a9a58")).toBe(1);
  });

  it("matches the ratios documented for the default Petrichor palette", () => {
    expect(contrastRatio("#2b2b2b", "#f4f4f2")).toBeCloseTo(12.86, 1);
    expect(contrastRatio("#34591d", "#f4f4f2")).toBeCloseTo(7.35, 1);
    expect(contrastRatio("#3d6b22", "#f4f4f2")).toBeCloseTo(5.74, 1);
    expect(contrastRatio("#8fb064", "#2b2b2b")).toBeCloseTo(5.77, 1);
    expect(contrastRatio("#ffffff", "#4f6b33")).toBeCloseTo(6.03, 1);
  });
});
