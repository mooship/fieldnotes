import { describe, expect, it } from "vitest";
import { ICON_NAMES } from "./icons";

describe("ICON_NAMES", () => {
  it("lists each icon once", () => {
    expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length);
  });

  it("uses lower-case kebab-case names", () => {
    for (const name of ICON_NAMES) {
      expect(name).toMatch(/^[a-z]+(-[a-z]+)*$/);
    }
  });
});
