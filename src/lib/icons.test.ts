import { describe, expect, it } from "vitest";
import { ICON_NAMES } from "./icons";

describe("ICON_NAMES", () => {
  it("lists each icon once", () => {
    expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length);
  });

  it("includes the icons the Malak, Settings and System Monitor entries use", () => {
    expect(ICON_NAMES).toEqual(
      expect.arrayContaining(["heart", "settings", "gauge"])
    );
  });

  it("includes the icon Dig Site uses", () => {
    expect(ICON_NAMES).toContain("dig");
  });

  it("uses lower-case kebab-case names", () => {
    for (const name of ICON_NAMES) {
      expect(name).toMatch(/^[a-z]+(-[a-z]+)*$/);
    }
  });
});
